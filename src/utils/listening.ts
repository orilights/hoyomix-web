import type { PlaylistItem, SongMediaItem } from '@/types/player'
import { account, enqueue, listenerId, participating, playStatsEnabled, randomId } from './listening-queue'

export function coverage(intervals: number[][], duration: number) {
  let end = 0
  let total = 0
  for (const [a, b] of intervals.sort((x, y) => x[0] - y[0])) {
    total += Math.max(0, b - Math.max(a, end))
    end = Math.max(end, b)
  }
  return Math.min(10000, Math.floor((total * 10000) / duration))
}
function personal() {
  return account.value?.enabled
    ? { id: randomId(), version: account.value.version, start: Date.now(), ms: 0, validAt: 0 }
    : undefined
}
function analysis() {
  const listener = listenerId()
  if (!listener)
    return
  const path = location.pathname.split('/')[1]
  return {
    listener,
    id: randomId(),
    source: [
      'album',
      'artist',
      'playlist',
      'search',
      'random',
      'radio',
      'song',
      'favorites',
    ].includes(path)
      ? path
      : 'other',
    client: matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop',
    quality: 0,
    intervals: [] as number[][],
    load: 0,
    wait: 0,
    stalls: 0,
    waiting: 0,
    attempts: [] as { name: string, ok: boolean, load: number, stalls: number, wait: number }[],
    since: Date.now(),
  }
}
function create(song: PlaylistItem) {
  const start = Date.now()
  return {
    song: song.songId,
    duration: (Number(song.duration) || 60) * 1000,
    start,
    id: randomId(),
    ms: 0,
    validAt: 0,
    last: 0,
    saved: -1,
    hours: new Map<number, number>(),
    pos: 0,
    playing: false,
    started: false,
    personal: personal(),
    analysis: analysis(),
    items: [] as SongMediaItem[],
  }
}
let current: ReturnType<typeof create> | undefined
watch(
  participating,
  (on) => {
    if (!on && current)
      current.analysis = undefined
  },
  { flush: 'sync' },
)
watch(
  account,
  (next, old) => {
    if (current && next?.version !== old?.version)
      current.personal = personal()
  },
  { flush: 'sync' },
)

function send(reason = 'progress') {
  const r = current
  if (!r)
    return
  if ((!r.started && reason === 'progress') || (r.saved === r.ms && reason !== 'skip'))
    return
  const changed = r.saved !== r.ms
  r.saved = r.ms
  const at = Math.max(Date.now(), r.last + 1)
  r.last = at
  const body = { song: r.song, start: r.start, ms: r.ms, validAt: r.validAt || undefined, at }
  if (changed && r.ms)
    enqueue('stats/plays', { ...body, id: r.id, hours: Array.from(r.hours.entries()) })
  const p = r.personal
  if (changed && p?.ms)
    enqueue('me/listens', { ...body, ...p, validAt: p.validAt || undefined })
  const a = r.analysis
  if (!a || (!r.started && reason === 'progress'))
    return
  const { intervals, since, waiting, ...metrics } = a
  enqueue('stats/insights', {
    ...body,
    ...metrics,
    attempts: a.attempts.map(x => ({ ...x })),
    skip: reason === 'skip',
    outcome: r.started ? 'success' : reason === 'failed' ? 'failed' : 'cancel',
    coverage: coverage(intervals, r.duration),
  })
}
export function finish(reason = 'stop') {
  send(reason)
  current = undefined
}
export function begin(song: PlaylistItem, reload = false) {
  if (!playStatsEnabled.value)
    return
  if (reload && current?.song === song.songId) {
    current.playing = false
    return
  }
  finish('skip')
  current = create(song)
}
export function media(items: SongMediaItem[]) {
  if (current)
    current.items = items
}
export function attempt(url: string) {
  const r = current
  const a = r?.analysis
  if (!r)
    return
  r.playing = false
  if (a) {
    a.waiting = 0
    const item = r.items.find(x => x.url === url)
    a.quality = item?.level ?? 0
    a.since = Date.now()
    if (a.attempts.length < 32)
      a.attempts.push({ name: item?.sourceName || '未知', load: 0, ok: false, wait: 0, stalls: 0 })
  }
}
function sync(audio: HTMLAudioElement) {
  const r = current
  if (!r || !r.playing || audio.seeking)
    return
  const pos = Math.round(audio.currentTime * 1000)
  const delta = pos - r.pos
  if (Number.isFinite(delta) && delta > 0 && delta <= 86400000) {
    // 按实际收听区间拆分跨小时进度，暂停和缓冲间隙不占用时长。
    const now = Date.now()
    let cursor = now - delta
    while (cursor < now) {
      const hour = Math.floor(cursor / 3600000)
      const end = Math.min(now, (hour + 1) * 3600000)
      r.hours.set(hour, (r.hours.get(hour) ?? 0) + end - cursor)
      cursor = end
    }
    const intervals = r.analysis?.intervals
    if (intervals) {
      const prev = intervals.at(-1)
      if (prev && prev[1] === r.pos)
        prev[1] = pos
      else intervals.push([r.pos, pos])
    }
    const threshold = Math.min(30000, r.duration / 2)
    const before = r.validAt
    for (const counter of [r, r.personal]) {
      if (!counter)
        continue
      counter.ms += counter === r ? delta : Math.min(delta, Math.max(0, now - counter.start))
      if (!counter.validAt && counter.ms >= threshold)
        counter.validAt = Date.now() - Math.floor(counter.ms - threshold)
    }
    if (!before && r.validAt)
      send()
  }
  r.pos = pos
}
export function observeAudio(audio: HTMLAudioElement, signal: AbortSignal) {
  const stop = watch(playStatsEnabled, (enabled, _, onCleanup) => {
    if (!enabled)
      return
    const controller = new AbortController()
    bindAudio(audio, controller.signal)
    onCleanup(() => controller.abort())
  }, { immediate: true, flush: 'sync' })
  signal.addEventListener('abort', stop, { once: true })
}
function bindAudio(audio: HTMLAudioElement, signal: AbortSignal) {
  for (const event of ['timeupdate', 'pause', 'waiting', 'playing', 'seeking', 'seeked', 'ended']) {
    audio.addEventListener(
      event,
      () => {
        const r = current
        if (!r)
          return
        const a = r.analysis
        if (event === 'playing' || event === 'seeked') {
          if (audio.paused || audio.seeking || (event === 'seeked' && !r.started))
            return
          r.pos = Math.round(audio.currentTime * 1000)
          r.playing = event === 'playing' || audio.readyState >= 3
          if (!r.playing)
            return
          if (a) {
            const now = Date.now()
            const last = a.attempts.at(-1)
            if (!r.started)
              a.load = now - r.start
            if (last && !last.ok) {
              last.ok = true
              last.load = now - a.since
            }
            if (a.waiting && now - a.waiting >= 500) {
              a.stalls++
              a.wait += now - a.waiting
              if (last) {
                last.stalls++
                last.wait += now - a.waiting
              }
            }
            a.waiting = 0
          }
          r.started = true
          return
        }
        sync(audio)
        if (event === 'timeupdate')
          return
        if (event === 'waiting' && a && r.playing && !audio.paused && !audio.seeking)
          a.waiting = Date.now()
        if (event !== 'waiting' && a)
          a.waiting = 0
        r.playing = false
        if (event === 'pause' && r.started)
          send()
        if (event === 'ended')
          finish()
      },
      // 先结算当前歌曲，再由播放器的 ended 回调切到下一首。
      { signal, capture: true },
    )
  }
}
watch(playStatsEnabled, (enabled, _, onCleanup) => {
  if (!enabled)
    return
  const controller = new AbortController()
  const { signal } = controller
  const timer = setInterval(send, 60000)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden)
      send()
  }, { signal })
  window.addEventListener('pagehide', () => send(), { signal })
  onCleanup(() => {
    current = undefined
    clearInterval(timer)
    controller.abort()
  })
}, { flush: 'sync' })
