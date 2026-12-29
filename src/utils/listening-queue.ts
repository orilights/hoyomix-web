import type { Channel, Preference } from '@/api/listening'
import { submit } from '@/api/listening'

interface Payload {
  id: string
  at: number
  version?: string
  listener?: string
}
interface Packet {
  key: string
  channel: Channel
  body: Payload
}
const pending = new Map<string, Packet>()
const key = 'listening.insights'
export function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), x =>
    x.toString(16).padStart(2, '0')).join('')
}
function read() {
  try {
    return localStorage.getItem(key)
  }
  catch {
    return 'off'
  }
}
export const playStatsEnabled = ref(false)
export const participating = ref(false)
export const account = shallowRef<Preference>()
let listener = ''
export function listenerId() {
  if (!playStatsEnabled.value || !participating.value)
    return ''
  if (!listener) {
    listener = read() || randomId()
    if (listener === 'off')
      return ''
    try {
      localStorage.setItem(key, listener)
    }
    catch {
      return ''
    }
  }
  return listener
}
let database: IDBDatabase | undefined
function store() {
  return database?.transaction('queue', 'readwrite').objectStore('queue')
}
function remove(k: string) {
  pending.delete(k)
  try {
    store()?.delete(k)
  }
  catch {}
}
function allowed(p: Packet) {
  if (p.body.at <= Date.now() - 86400000)
    return false
  if (p.channel === 'stats/insights')
    return participating.value && p.body.listener === listenerId()
  if (p.channel === 'me/listens')
    return account.value?.enabled && p.body.version === account.value.version
  return true
}
function discard(channel: Channel) {
  for (const p of pending.values()) {
    if (channel === p.channel && !allowed(p))
      remove(p.key)
  }
  try {
    const req = store()?.openCursor()
    if (req) {
      req.onsuccess = () => {
        const c = req.result
        if (c) {
          const p = c.value as Packet
          if (channel === p.channel && !allowed(p))
            c.delete()
          c.continue()
        }
      }
    }
  }
  catch {}
}
export function setParticipation(on: boolean, external = false) {
  if (!external) {
    try {
      if (on)
        localStorage.removeItem(key)
      else localStorage.setItem(key, 'off')
    }
    catch {
      if (on)
        return
    }
  }
  participating.value = on
  listener = ''
  if (!on)
    discard('stats/insights')
}
let sending = false
export async function flush() {
  if (!playStatsEnabled.value || sending)
    return
  sending = true
  const blocked = new Set<Channel>()
  try {
    for (const p of pending.values()) {
      if (!playStatsEnabled.value)
        break
      if (p.channel === 'me/listens' && !account.value && p.body.at > Date.now() - 86400000)
        continue
      if (!allowed(p)) {
        remove(p.key)
        continue
      }
      if (blocked.has(p.channel))
        continue
      try {
        const code = await submit(p.channel, p.body)
        if (code === 409 && p.channel === 'me/listens')
          window.dispatchEvent(new Event('listening-refresh'))
        if (code < 300 || [400, 403, 409, 422].includes(code))
          remove(p.key)
        else blocked.add(p.channel)
      }
      catch {
        blocked.add(p.channel)
      }
    }
  }
  finally {
    sending = false
  }
}
export function enqueue<T extends Payload>(channel: Channel, body: T) {
  const packet = { key: `${body.id}-${body.at}`, channel, body }
  if (!playStatsEnabled.value || !allowed(packet))
    return
  pending.set(packet.key, packet)
  if (pending.size > 3000)
    remove(pending.keys().next().value!)
  try {
    store()?.put(packet)
  }
  catch {}
  void flush()
}
export function initQueue(signal: AbortSignal) {
  participating.value = read() !== 'off'
  try {
    const req = indexedDB.open('hoyomix-listening', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('queue', { keyPath: 'key' })
    req.onsuccess = () => {
      if (signal.aborted) {
        req.result.close()
        return
      }
      database = req.result
      const all = store()!.getAll()
      all.onsuccess = () => {
        if (signal.aborted)
          return
        for (const p of all.result as Packet[]) pending.set(p.key, p)
        while (pending.size > 3000)
          remove(pending.keys().next().value!)
        for (const p of pending.values()) {
          try {
            store()?.put(p)
          }
          catch {}
        }
        void flush()
      }
    }
  }
  catch {}
  window.addEventListener('online', flush, { signal })
  window.addEventListener('storage', (e) => {
    if (e.key === key || !e.key)
      setParticipation(read() !== 'off', true)
    if (e.key === 'listening.refresh')
      window.dispatchEvent(new Event('listening-refresh'))
  }, { signal })
  const stop = watch(
    account,
    (value, old) => {
      if (value || old)
        discard('me/listens')
      void flush()
    },
    { flush: 'sync' },
  )
  const timer = setInterval(flush, 30000)
  signal.addEventListener('abort', () => {
    stop()
    clearInterval(timer)
    database?.close()
    database = undefined
    pending.clear()
    listener = ''
  }, { once: true })
}
