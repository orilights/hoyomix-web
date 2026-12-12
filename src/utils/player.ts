import type { SongLoudness } from '@/types/core'

export function trackGain(loudness?: SongLoudness | null) {
  if (!loudness || !Number.isFinite(loudness.integratedLufs) || !Number.isFinite(loudness.truePeakDb))
    return 1
  // 目标 -18 LUFS，预留 1 dB 真峰值余量，最多提升 6 dB。
  const db = Math.min(-18 - loudness.integratedLufs, -1 - loudness.truePeakDb, 6)
  return 10 ** (db / 20)
}

type PlayerEventType
  = | 'play'
    | 'pause'
    | 'ended'
    | 'timeupdate'
    | 'error'
    | 'bufferupdate'
    | 'loading'
    | 'canplay'
    | 'durationchange'

type PlayerEventCallback = (...args: any[]) => void

export class AudioPlayer {
  private audio: HTMLAudioElement
  private audioEvents = new AbortController()
  private audioContext: AudioContext | null = null
  private gainNode: GainNode | null = null
  private songGain = 1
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
    this.analyser.connect(this.audioContext.destination)
    this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount)
  }

  private applyGain(smooth = false) {
    if (!this.gainNode || !this.audioContext)
      return
    const gain = this.gainNode.gain
    const now = this.audioContext.currentTime
    const target = this.normalize ? this.songGain : 1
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
    this.songGain = trackGain(loudness)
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
    const listen = (event: keyof HTMLMediaElementEventMap, callback: () => void) => {
      this.audio.addEventListener(event, callback, { signal: this.audioEvents.signal })
    }
    listen('play', () => this.emit('play'))
    listen('pause', () => this.emit('pause'))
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
          if (revision === this.playRevision)
            this.play().catch(() => {})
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
    this.emit('loading', true)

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
