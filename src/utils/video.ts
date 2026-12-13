import type { SongTagsChange } from '@/types/core'
import type { VideoSource } from '@/types/tag'
import { t } from '@/i18n'

export interface VideoLink {
  title: string
  sources: VideoSource[]
}

export function videoPatch(original: VideoLink[], draft: VideoLink[]): SongTagsChange {
  const before = new Map(original.map(v => [v.title, v.sources]))
  // 历史标题可能含首尾空格，未改名时保留原始元数据键。
  const titleKey = (title: string) => before.has(title) ? title : title.trim()
  const titles = new Set(draft.map(v => titleKey(v.title)))
  const remove = original.filter(v => !titles.has(v.title)).map(v => ({ tagType: 'video', tagName: v.title }))
  const add = draft.flatMap(({ title, sources }) => {
    const tagName = titleKey(title)
    const old = before.get(tagName)
    if (old?.length === sources.length && old.every((s, i) => s.link === sources[i]?.link))
      return []
    return [{ tagType: 'video', tagName, tagData: JSON.stringify({ sources }) }]
  })
  return { add, remove }
}

const videoSourceMap: Record<string, string> = {
  get web() {
    return t('SongVideoEditDialog.official_website')
  },
  get mys() {
    return t('SongVideoEditDialog.hoyolab_china')
  },
  bilibili: 'Bilibili',
}

export function videoSourceName(source: string) {
  return videoSourceMap[source] || source
}
