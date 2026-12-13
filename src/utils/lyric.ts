import type { PlatformInfoMap } from '@/types/core'
import type { WordLyricLine } from '@/types/word-lyrics'

export function selectLyricProvider(platforms: PlatformInfoMap, preferred: 'ncm' | 'qq' = 'ncm'): 'ncm' | 'qq' | null {
  if (preferred === 'ncm') {
    if (platforms.ncm)
      return 'ncm'
    if (platforms.qq)
      return 'qq'
  }
  else {
    if (platforms.qq)
      return 'qq'
    if (platforms.ncm)
      return 'ncm'
  }
  return null
}

export interface LyricLine {
  time: number | null
  text: string
  translation?: string
  wordLine?: WordLyricLine
}

export const LRC_LEAD_SECONDS = 0.4

/** 已按时间排序的 LRC 歌词中，查找最后一句不晚于给定时间的歌词。 */
export function findLrcLineIndex(lines: readonly LyricLine[], time: number): number {
  let left = 0
  let right = lines.length
  while (left < right) {
    const middle = Math.floor((left + right) / 2)
    if (lines[middle].time! <= time)
      left = middle + 1
    else
      right = middle
  }
  return left - 1
}

const lrcLineRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/g
const ncmOpeningTag = /^[^\S\r\n]*(\[00:00\.00)-1\]/gm

function parseLrc(lrc: string): Map<number, string> {
  const map = new Map<number, string>()
  for (const line of lrc.split('\n')) {
    const matches = [...line.matchAll(lrcLineRegex)]
    if (matches.length === 0)
      continue
    const text = line.replace(lrcLineRegex, '').trim()
    for (const match of matches) {
      const minutes = Number.parseInt(match[1], 10)
      const seconds = Number.parseInt(match[2], 10)
      const ms = Number.parseInt(match[3].padEnd(3, '0'), 10)
      // 精确到 10ms，用于模糊匹配
      const time = Math.round((minutes * 60 + seconds + ms / 1000) * 100) / 100
      // 同时演唱的声部共用一个时间段；空行保留为上一句的结束标记。
      const previous = map.get(time)
      map.set(time, previous && text ? `${previous}\n${text}` : previous || text)
    }
  }
  return map
}

function findTranslation(transMap: Map<number, string>, time: number): string | undefined {
  if (transMap.has(time))
    return transMap.get(time)
  for (const [tTime, tText] of transMap) {
    if (Math.abs(tTime - time) <= 0.01)
      return tText
  }
  return undefined
}

export function mergeLyrics(content: string, translation: string): LyricLine[] {
  if (!content)
    return []

  // 网易云开头标记可能用于无时间轴的正文，保留原有分行。
  if (content.search(lrcLineRegex) === -1) {
    return content.replace(ncmOpeningTag, '')
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0)
      .map(text => ({ time: null, text }))
  }

  const originMap = parseLrc(content.replace(ncmOpeningTag, '$1]'))
  const transMap = translation ? parseLrc(translation) : new Map<number, string>()

  const lines: LyricLine[] = []
  for (const [time, text] of originMap) {
    let trans = transMap.size > 0 ? findTranslation(transMap, time) : undefined
    if (trans === '//' || trans === '/')
      trans = undefined
    lines.push({ time, text, translation: trans })
  }

  return lines.sort((a, b) => a.time! - b.time!)
}
