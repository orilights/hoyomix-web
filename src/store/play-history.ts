import type { PlaylistItem } from '@/types/player'
import { useEventListener } from '@vueuse/core'
import { defineStore } from 'pinia'

interface HistoryEntry {
  song: PlaylistItem
  playedAt: number
}

const historyLimit = 1000
const historyKey = 'play-history'

// 只保留展示和重新入队需要的字段，避免保存原播放来源、地图等附加信息。
function snapshot(song: PlaylistItem): PlaylistItem {
  return {
    songId: song.songId,
    songName: song.songName,
    songDescription: song.songDescription,
    duration: song.duration,
    albumId: song.albumId,
    albumName: song.albumName,
    albumCoverUrl: song.albumCoverUrl,
    platforms: song.platforms,
    albumPlatforms: song.albumPlatforms,
  }
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  const entry = value as HistoryEntry | null
  const song = entry?.song
  if (!song || !Number.isSafeInteger(entry.playedAt) || entry.playedAt <= 0 || !Number.isFinite(new Date(entry.playedAt).getTime()))
    return false
  return Number.isSafeInteger(song.songId) && song.songId > 0
    && Number.isSafeInteger(song.albumId)
    && typeof song.songName === 'string' && typeof song.albumName === 'string'
    && typeof song.songDescription === 'string'
    && typeof song.duration === 'string' && Number.isFinite(Number(song.duration))
    && song.platforms != null && typeof song.platforms === 'object'
    && song.albumPlatforms != null && typeof song.albumPlatforms === 'object'
    && (song.albumCoverUrl == null || typeof song.albumCoverUrl === 'string')
}

function restoreEntries(value: unknown) {
  if (!Array.isArray(value))
    return []
  const latest = new Map<number, HistoryEntry>()
  for (const entry of value) {
    if (!isHistoryEntry(entry))
      continue
    const { song, playedAt } = entry
    const previous = latest.get(song.songId)
    if (!previous || previous.playedAt < playedAt)
      latest.set(song.songId, { song: snapshot(song), playedAt })
  }
  return [...latest.values()].sort((a, b) => b.playedAt - a.playedAt).slice(0, historyLimit)
}

export const usePlayHistoryStore = defineStore(historyKey, () => {
  const entries = shallowRef<HistoryEntry[]>([])

  // 重新读取最新值，避免其他标签页清空或删除的记录在下次播放时被写回。
  useEventListener(window, 'storage', (event) => {
    if (event.storageArea !== localStorage || (event.key !== null && event.key !== historyKey))
      return
    if (localStorage.getItem(historyKey) === null)
      clear()
    else
      usePlayHistoryStore().$hydrate()
  })

  function record(song: PlaylistItem) {
    const rest = entries.value.filter(entry => entry.song.songId !== song.songId)
    entries.value = [{ song: snapshot(song), playedAt: Date.now() }, ...rest.slice(0, historyLimit - 1)]
  }

  function remove(songId: number) {
    entries.value = entries.value.filter(entry => entry.song.songId !== songId)
  }

  function clear() {
    entries.value = []
  }

  return { entries, record, remove, clear }
}, {
  persist: {
    pick: ['entries'],
    serializer: {
      serialize: JSON.stringify,
      deserialize: raw => ({ entries: restoreEntries(JSON.parse(raw)?.entries) }),
    },
  },
})
