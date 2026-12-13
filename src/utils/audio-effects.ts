import type { ReverbSettings } from './reverb'
import { createReverb } from './reverb'

export const bands = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]

export interface Equalizer {
  gains: number[]
  auto: boolean
  preamp: number
}

export interface AudioEffectsSettings extends Equalizer {
  enabled: boolean
  eq: boolean
  bass: number
  width: number
  balance: number
  reverb?: ReverbSettings
}

function createFilters(context: BaseAudioContext) {
  return [...bands, 100].map((frequency, i) => {
    const node = context.createBiquadFilter()
    node.type = i === 0 || i === bands.length ? 'lowshelf' : i === bands.length - 1 ? 'highshelf' : 'peaking'
    node.frequency.value = Math.min(frequency, context.sampleRate * 0.49)
    node.Q.value = 1.4
    return node
  })
}

function filterGains(settings: AudioEffectsSettings) {
  return [...bands.map((_, i) => settings.eq ? settings.gains[i]! : 0), settings.bass * 0.08]
}

// 独立的系数计算节点不参与播放，避免预览读到平滑过渡中的增益。
function createMeter(rate: number) {
  const filters = createFilters(new OfflineAudioContext(2, 1, rate))
  const hz = Float32Array.from({ length: 513 }, (_, i) => 20 * (Math.min(rate / 2, 20000) / 20) ** (i / 512))
  const frequencies = Float32Array.from([...hz, 0, rate / 2])
  const magnitude = new Float32Array(frequencies.length)
  const phase = new Float32Array(frequencies.length)
  return {
    rate,
    measure(settings: AudioEffectsSettings) {
      const db = new Float32Array(frequencies.length)
      filterGains(settings).forEach((gain, i) => {
        if (!gain)
          return
        const filter = filters[i]!
        filter.gain.value = gain
        filter.getFrequencyResponse(frequencies, magnitude, phase)
        for (let j = 0; j < db.length; j++)
          db[j] = db[j]! + 20 * Math.log10(magnitude[j]!)
      })
      // 声道矩阵每行绝对值之和为 max(1, width)，扩宽时也要预留余量。
      // 湿声按两倍参考幅度预留混合余量，实际瞬时峰值仍取决于信号。
      const mixGain = 1 + (settings.reverb?.mix ?? 0)
      const boost = Math.max(0, ...db) + 20 * Math.log10(Math.max(1, settings.width / 100) * mixGain)
      const autoDb = boost > 0.001 ? -Math.ceil((boost + 1) * 10) / 10 : 0
      return { curve: db.subarray(0, hz.length), preamp: settings.auto ? autoDb : settings.preamp }
    },
  }
}

let meter: ReturnType<typeof createMeter> | undefined
export function measureEffects(settings: AudioEffectsSettings, rate = 48000) {
  if (meter?.rate !== rate)
    meter = createMeter(rate)
  return meter.measure(settings)
}

export function createEffects(context: BaseAudioContext, input: AudioNode, output: AudioNode) {
  const dry = context.createGain()
  const wet = context.createGain()
  const preamp = context.createGain()
  // 单声道源先按 speakers 规则扩为双声道，再拆分。
  preamp.channelCount = 2
  preamp.channelCountMode = 'explicit'
  const filters = createFilters(context)
  const splitter = context.createChannelSplitter(2)
  const merger = context.createChannelMerger(2)
  input.connect(dry).connect(output)
  const filtered = filters.reduce<AudioNode>((source, filter) => source.connect(filter), preamp)
  const reverb = createReverb(context, filtered, splitter)
  const matrix = Array.from({ length: 4 }, (_, i) => {
    const gain = context.createGain()
    splitter.connect(gain, i % 2)
    gain.connect(merger, 0, Math.floor(i / 2))
    return gain
  })
  merger.connect(wet)
  wet.gain.value = 0
  let connected = false
  let active = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function apply(settings: AudioEffectsSettings, smooth: boolean, playing = true) {
    const now = context.currentTime
    function set(param: AudioParam, target: number, fade = false) {
      const current = param.value
      param.cancelScheduledValues(now)
      if (smooth && (connected || fade)) {
        param.setValueAtTime(current, now)
        if (param === preamp.gain)
          param.exponentialRampToValueAtTime(target, now + 0.025)
        else
          param.linearRampToValueAtTime(target, now + (fade ? 0.08 : 0.025))
      }
      else {
        param.setValueAtTime(target, now)
      }
    }

    if (active !== settings.enabled) {
      active = settings.enabled
      clearTimeout(timer)
      set(dry.gain, active ? 0 : 1, true)
      set(wet.gain, active ? 1 : 0, true)
      if (!active) {
        timer = setTimeout(() => {
          reverb.clear()
          input.disconnect(preamp)
          wet.disconnect(output)
          connected = false
        }, smooth ? 100 : 0)
      }
    }
    if (!active)
      return

    if (playing)
      reverb.apply(settings.reverb, smooth && connected)
    else
      reverb.clear()
    const { preamp: db } = measureEffects(settings, context.sampleRate)
    set(preamp.gain, 10 ** (db / 20))
    filterGains(settings).forEach((gain, i) => set(filters[i]!.gain, gain))
    // M ± width × S 展开成左右声道的直接增益和交叉增益。
    const direct = (1 + settings.width / 100) / 2
    const left = 1 - Math.max(0, settings.balance / 100)
    const right = 1 + Math.min(0, settings.balance / 100)
    const gains = [direct * left, (1 - direct) * left, (1 - direct) * right, direct * right]
    matrix.forEach((node, i) => set(node.gain, gains[i]!))
    if (!connected) {
      input.connect(preamp)
      wet.connect(output)
      connected = true
    }
  }
  return {
    apply,
    getPreampDb: () => active ? 20 * Math.log10(preamp.gain.value) : undefined,
    clearReverb: reverb.clear,
    restoreReverb(settings: AudioEffectsSettings) {
      if (active)
        reverb.apply(settings.reverb, false)
    },
    dispose() {
      clearTimeout(timer)
      reverb.clear()
    },
  }
}
