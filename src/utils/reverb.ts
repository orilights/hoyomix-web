export const rooms = {
  studio: { delay: 5, decay: 0.35, cutoff: 8200, early: 0.65 },
  room: { delay: 10, decay: 0.7, cutoff: 5600, early: 0.5 },
  hall: { delay: 24, decay: 1.8, cutoff: 7000, early: 0.32 },
  theatre: { delay: 36, decay: 2.4, cutoff: 4800, early: 0.4 },
  church: { delay: 45, decay: 3.6, cutoff: 4200, early: 0.24 },
  ethereal: { delay: 65, decay: 4.8, cutoff: 9000, early: 0.08 },
}

export type Room = keyof typeof rooms
export interface ReverbSettings {
  room: Room
  mix: number
}

// 固定种子的双声道脉冲响应。早期反射之后接扩散尾音，decay 秒后振幅下降 60 dB。
function createImpulse(context: BaseAudioContext, room: Room) {
  const { delay, decay, cutoff, early } = rooms[room]
  const rate = context.sampleRate
  const start = Math.round(rate * delay / 1000)
  const length = Math.ceil(rate * decay)
  const buffer = context.createBuffer(2, start + length, rate)
  const decayFactor = 0.001 ** (1 / length)
  const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / rate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let seed = delay * 97 + channel
    let noise = 0
    let envelope = 1
    let energy = 0
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      noise += alpha * (seed / 2147483648 - 1 - noise)
      const sample = noise * envelope * Math.min(1, i / (rate * 0.012))
      data[start + i] = sample
      energy += sample * sample
      envelope *= decayFactor
    }
    // 归一化尾音能量，避免长混响比短混响响得多。
    const gain = Math.sqrt((1 - early) / energy)
    for (let i = start; i < data.length; i++)
      data[i] = data[i]! * gain
    const offsets = channel ? [0.08, 0.66, 1.12, 1.84] : [0, 0.45, 1.27, 1.63]
    offsets.forEach((offset, i) => {
      const index = start + Math.round(start * offset)
      data[index] = data[index]! + Math.sqrt(early) * [0.7, -0.5, 0.4, 0.316][i]!
    })
  }
  return buffer
}

export function createReverb(context: BaseAudioContext, input: AudioNode, output: AudioNode) {
  const direct = context.createGain()
  input.connect(direct).connect(output)
  let cached: { room: Room, buffer: AudioBuffer } | undefined
  let current: ReturnType<typeof connect> | undefined
  let lastMix = 0
  const fading = new Set<ReturnType<typeof connect>>()

  function connect(room: Room) {
    if (cached?.room !== room)
      cached = { room, buffer: createImpulse(context, room) }
    const convolver = context.createConvolver()
    convolver.normalize = false
    convolver.buffer = cached.buffer
    const level = context.createGain()
    level.gain.value = 0
    input.connect(convolver).connect(level).connect(output)
    return { room, convolver, level, timer: undefined as ReturnType<typeof setTimeout> | undefined }
  }

  function disconnect(branch: ReturnType<typeof connect>) {
    clearTimeout(branch.timer)
    input.disconnect(branch.convolver)
    branch.convolver.disconnect()
    branch.level.disconnect()
    fading.delete(branch)
  }

  function clear() {
    if (current)
      disconnect(current)
    current = undefined
    lastMix = 0
    fading.forEach(disconnect)
    direct.gain.cancelScheduledValues(context.currentTime)
    direct.gain.value = 1
  }

  function apply(settings: ReverbSettings | undefined, smooth: boolean) {
    const mix = settings?.mix ?? 0
    const room = mix ? settings?.room : undefined
    if (room === current?.room && mix === lastMix)
      return
    lastMix = mix
    const now = context.currentTime
    const duration = smooth ? (current?.room === room ? 0.03 : 0.18) : 0
    function fade(param: AudioParam, target: number) {
      const value = param.value
      param.cancelScheduledValues(now)
      param.setValueAtTime(duration ? value : target, now)
      if (duration)
        param.linearRampToValueAtTime(target, now + duration)
    }

    if (current && current.room !== room) {
      const old = current
      current = undefined
      if (duration) {
        fade(old.level.gain, 0)
        fading.add(old)
        old.timer = setTimeout(disconnect, duration * 1000 + 30, old)
      }
      else {
        disconnect(old)
      }
    }
    if (room && !current)
      current = connect(room)
    fade(direct.gain, 1 - mix)
    if (current)
      fade(current.level.gain, mix)
  }

  return { apply, clear }
}
