import type { ShuffleState } from './shuffle'
import type { PlaylistItem, PlayMode } from '@/types/player'
import { getShuffleNextId, getShufflePrevId } from './shuffle'

interface Queue {
  playlist: readonly PlaylistItem[]
  currentIndex: number
  playMode: PlayMode
  shuffleState: ShuffleState
}

interface PlaybackTarget {
  index: number
  historyIndex?: number
}

// 只计算目标，定时器允许切歌后再由 Store 推进随机历史。
export function adjacentSong(queue: Queue, direction: -1 | 1): PlaybackTarget | null {
  const { playlist, currentIndex, playMode, shuffleState } = queue
  const length = playlist.length
  if (!length)
    return null
  if (playMode === 'single')
    return { index: currentIndex }
  if (playMode === 'loop')
    return { index: (currentIndex + direction + length) % length }
  if (playMode === 'shuffle') {
    const id = direction === 1 ? getShuffleNextId(shuffleState) : getShufflePrevId(shuffleState)
    if (id === undefined)
      return null
    const cursor = shuffleState.cursor + direction
    return {
      index: playlist.findIndex(song => song.songId === id),
      historyIndex: cursor < shuffleState.history.length ? cursor : undefined,
    }
  }
  const index = currentIndex + direction
  return index >= 0 && index < length ? { index } : null
}

// 将已有歌曲移到当前曲之后，移除前方歌曲时当前索引随之前移。
export function nextInsertion(queue: Queue, songId: number) {
  const existing = queue.playlist.findIndex(song => song.songId === songId)
  if (existing !== -1 && existing === queue.currentIndex)
    return null
  const current = existing !== -1 && existing < queue.currentIndex ? queue.currentIndex - 1 : queue.currentIndex
  return { existing, current, index: Math.max(0, current + 1) }
}

export function indexAfterMove(current: number, from: number, to: number) {
  if (current === from)
    return to
  if (from < current && current <= to)
    return current - 1
  if (to <= current && current < from)
    return current + 1
  return current
}
