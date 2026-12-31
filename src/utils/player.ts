import type { AudioEffectsSettings } from './audio-effects'
import type { SongLoudness } from '@/types/core'
import { createEffects } from './audio-effects'
import { attempt, finish, observeAudio } from './listening'

export const normalizationLimits = {
  targetLufs: -18,
  peakDb: -1,
  maxBoostDb: 6,
} as const

function calculateNormalization(loudness?: SongLoudness | null) {
  if (!loudness || !Number.isFinite(loudness.integratedLufs) || !Number.isFinite(loudness.truePeakDb))
    return null
  const { targetLufs, peakDb, maxBoostDb } = normalizationLimits
  const desiredDb = targetLufs - loudness.integratedLufs
  const headroomDb = peakDb - loudness.truePeakDb
  const gainDb = Math.min(desiredDb, headroomDb, maxBoostDb)
  return { ...loudness, desiredDb, headroomDb, gainDb }
}

function trackGain(loudness?: SongLoudness | null) {
  const normalization = calculateNormalization(loudness)
  return normalization ? 10 ** (normalization.gainDb / 20) : 1
}

type PlayerEventType
  = | 'play'
    | 'playing'
    | 'pause'
    | 'ended'
    | 'timeupdate'
    | 'error'
    | 'bufferupdate'
    | 'loading'
    | 'canplay'
    | 'durationchange'

type PlayerEventCallback = (...args: any[]) => void

class AudioPlayer {
  private audio: HTMLAudioElement
  private audioEvents = new AbortController()
  private audioContext: AudioContext | null = null
  private effects?: ReturnType<typeof createEffects>
  private settings?: AudioEffectsSettings
  private gainNode: GainNode | null = null
  private loudness: SongLoudness | null = null
  private normalize = false
  private analyser: AnalyserNode | null = null
  private sourceNode: MediaElementAudioSourceNode | null = null
  private listeners = new Map<PlayerEventType, Set<PlayerEventCallback>>()
  private frequencyData: Uint8Array<ArrayBuffer> | null = null
  public urls: string[] = []
  private urlIndex = 0
  private audioContextEnabled = true
  private playRevision = 0

  constructor() {
    this.audio = new Audio()
    this.audio.crossOrigin = 'anonymous'
    this.bindAudioEvents()
  }

  private initAudioContext() {
    if (!this.audioContextEnabled || this.audioContext)
      return
    this.audioContext = new AudioContext()
    this.sourceNode = this.audioContext.createMediaElementSource(this.audio)
    this.analyser = this.audioContext.createAnalyser()
    this.analyser.fftSize = 256
    this.gainNode = this.audioContext.createGain()
    this.applyGain()
    this.sourceNode.connect(this.gainNode)
    this.gainNode.connect(this.analyser)
    if (this.settings)
      this.setEffects(this.settings, false)
    this.analyser.connect(this.audioContext.destination)
    this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount)
  }

  setEffects(settings: AudioEffectsSettings, smooth = !this.audio.paused) {
    this.settings = settings
    if (!this.audioContext || !this.gainNode || !this.analyser)
      return
    if (!this.effects && settings.enabled) {
      this.gainNode.disconnect(this.analyser)
      this.effects = createEffects(this.audioContext, this.gainNode, this.analyser)
    }
    this.effects?.apply(settings, smooth && this.audioContext.state === 'running', !this.audio.paused && !this.audio.seeking)
  }

  private applyGain(smooth = false) {
    if (!this.gainNode || !this.audioContext)
      return
    const gain = this.gainNode.gain
    const now = this.audioContext.currentTime
    const target = this.normalize ? trackGain(this.loudness) : 1
    const current = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(smooth ? current : target, now)
    if (smooth)
      gain.linearRampToValueAtTime(target, now + 0.2)
  }

  setNormalization(enabled: boolean) {
    this.normalize = enabled
    this.applyGain(!this.audio.paused)
  }

  setSongLoudness(loudness?: SongLoudness | null) {
    this.loudness = loudness ?? null
    this.applyGain()
  }

  setAudioContextEnabled(enabled: boolean) {
    this.audioContextEnabled = enabled
    if (!enabled && this.audioContext) {
      // 已绑定 Web Audio 的元素不能再次绑定，关闭时换回原生播放。
      const previous = this.audio
      const { src, volume, currentTime, paused } = previous
      this.audioEvents.abort()
      this.audioEvents = new AbortController()
      previous.pause()
      previous.removeAttribute('src')
      previous.load()
      void this.audioContext.close()
      this.effects?.dispose()
      this.effects = undefined
      this.audioContext = null
      this.gainNode = null
      this.sourceNode = null
      this.analyser = null
      this.frequencyData = null
      this.audio = new Audio()
      this.audio.crossOrigin = 'anonymous'
      this.audio.volume = volume
      this.bindAudioEvents()
      if (src) {
        this.audio.src = src
        this.audio.currentTime = currentTime
        if (!paused)
          void this.play().catch(() => {})
      }
    }
    else if (enabled && !this.audio.paused) {
      this.initAudioContext()
      void this.audioContext?.resume()
    }
  }

  private bindAudioEvents() {
    observeAudio(this.audio, this.audioEvents.signal)
    const listen = (event: keyof HTMLMediaElementEventMap, callback: () => void) => {
      this.audio.addEventListener(event, callback, { signal: this.audioEvents.signal })
    }
    const restoreReverb = () => {
      if (this.settings && !this.audio.paused && !this.audio.seeking)
        this.effects?.restoreReverb(this.settings)
    }
    listen('seeking', () => this.effects?.clearReverb())
    listen('seeked', restoreReverb)
    listen('play', () => {
      restoreReverb()
      this.emit('play')
    })
    listen('pause', () => {
      if (this.audio.paused)
        this.effects?.clearReverb()
      this.emit('pause')
    })
    listen('ended', () => this.emit('ended'))
    listen('canplay', () => this.emit('canplay'))

    listen('timeupdate', () => {
      this.emit('timeupdate', this.audio.currentTime)
      this.emitBufferUpdate()
    })

    listen('durationchange', () => {
      if (this.audio.duration && Number.isFinite(this.audio.duration)) {
        this.emit('durationchange', this.audio.duration)
      }
    })

    listen('waiting', () => {
      this.emit('loading', true)
    })

    listen('playing', () => {
      this.emit('loading', false)
      this.emit('playing')
    })

    listen('error', () => {
      // 尝试下一个 URL
      if (this.urlIndex < this.urls.length - 1) {
        const revision = this.playRevision
        this.urlIndex++
        this.loadUrl(this.urls[this.urlIndex])
        // 自动重试播放：等新 URL 可播放后自动调用 play()
        const onCanPlay = () => {
          this.audio.removeEventListener('canplay', onCanPlay)
          if (revision === this.playRevision) {
            this.play().catch(() => {
              if (revision === this.playRevision && !this.audio.error)
                finish('failed')
            })
          }
        }
        listen('canplay', onCanPlay)
      }
      else {
        this.emit('error', new Error(this.audio.error?.message || 'Audio load error'))
      }
    })
  }

  private emitBufferUpdate() {
    if (this.audio.buffered.length > 0) {
      const bufferedEnd = this.audio.buffered.end(this.audio.buffered.length - 1)
      this.emit('bufferupdate', bufferedEnd)
    }
  }

  private async loadUrl(url: string) {
    attempt(url)
    this.emit('loading', true)

    this.effects?.clearReverb()
    this.audio.src = url
    this.audio.load()
  }

  async loadSong(urls: string[]) {
    this.pause()
    const revision = this.playRevision
    this.urls = urls
    this.urlIndex = 0

    this.initAudioContext()

    if (this.audioContext?.state === 'suspended') {
      await this.audioContext.resume()
    }

    if (revision === this.playRevision && urls.length > 0) {
      await this.loadUrl(urls[0])
    }
  }

  get retrying() {
    return this.urlIndex > 0 && !this.audio.error
  }

  async play() {
    const revision = this.playRevision
    this.initAudioContext()
    if (this.audioContext?.state === 'suspended') {
      await this.audioContext.resume()
    }
    if (revision === this.playRevision)
      await this.audio.play()
  }

  pause() {
    this.playRevision++
    this.audio.pause()
  }

  resetSource() {
    this.pause()
    this.setSongLoudness()
    this.urls = []
    this.urlIndex = 0
    this.audio.removeAttribute('src')
    this.audio.load()
  }

  seek(time: number) {
    if (Number.isFinite(time)) {
      this.audio.currentTime = time
    }
  }

  setVolume(volume: number) {
    this.audio.volume = Math.max(0, Math.min(1, volume))
  }

  getPlaybackInfo() {
    const url = this.urls[this.urlIndex]
    return {
      url,
      contextState: this.audioContext?.state,
      preampDb: this.effects?.getPreampDb(),
      sampleRate: this.audioContext?.sampleRate,
      normalization: url ? calculateNormalization(this.loudness) : null,
      appliedDb: url && this.gainNode ? 20 * Math.log10(this.gainNode.gain.value) : 0,
      volume: this.audio.muted ? 0 : this.audio.volume,
      failed: !!this.audio.error,
    }
  }

  get currentTime(): number {
    return this.audio.currentTime
  }

  get duration(): number {
    const d = this.audio.duration
    return Number.isFinite(d) ? d : 0
  }

  get volume(): number {
    return this.audio.volume
  }

  get paused(): boolean {
    return this.audio.paused
  }

  get ended(): boolean {
    return this.audio.ended
  }

  getFrequencyData(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyser || !this.frequencyData)
      return null
    this.analyser.getByteFrequencyData(this.frequencyData)
    return this.frequencyData
  }

  getBufferedEnd(): number {
    if (this.audio.buffered.length > 0) {
      return this.audio.buffered.end(this.audio.buffered.length - 1)
    }
    return 0
  }

  on(event: PlayerEventType, callback: PlayerEventCallback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event)!.add(callback)
  }

  off(event: PlayerEventType, callback: PlayerEventCallback) {
    this.listeners.get(event)?.delete(callback)
  }

  private emit(event: PlayerEventType, ...args: any[]) {
    this.listeners.get(event)?.forEach(cb => cb(...args))
  }

  destroy() {
    this.audioEvents.abort()
    this.audio.pause()
    this.audio.src = ''
    this.listeners.clear()
    if (this.audioContext) {
      this.audioContext.close()
      this.effects?.dispose()
      this.effects = undefined
      this.audioContext = null
    }
  }
}

// 全局单例
let playerInstance: AudioPlayer | null = null

export function getAudioPlayer(): AudioPlayer {
  if (!playerInstance) {
    playerInstance = new AudioPlayer()
  }
  return playerInstance
}
