import type { LocationQueryRaw, RouteLocationRaw } from 'vue-router'
import type { SearchResultItem, SearchType } from '@/types/search'
import { t } from '@/i18n'

export const searchTypeOptions: { label: string, value: SearchType | undefined }[] = [
  { get label() {
    return t('search.all')
  }, value: undefined },
  { get label() {
    return t('SongList.song')
  }, value: 'song' },
  { get label() {
    return t('SongList.album')
  }, value: 'album' },
  { get label() {
    return t('search.album_series')
  }, value: 'series' },
  { get label() {
    return t('search.game')
  }, value: 'product' },
  { get label() {
    return t('search.artist')
  }, value: 'artist' },
]

export function parseSearchType(value: unknown): SearchType | undefined {
  return searchTypeOptions.find(option => option.value === value)?.value
}

export function searchQuery(keyword: string, type?: SearchType, page = 1): LocationQueryRaw {
  return {
    q: keyword.trim() || undefined,
    type,
    page: keyword.trim() && page > 1 ? String(page) : undefined,
  }
}

export function searchResultRoute(item: SearchResultItem): RouteLocationRaw {
  switch (item.type) {
    case 'song': return { name: 'MusicInfo', params: { albumId: item.albumId, musicId: item.id } }
    case 'album': return { name: 'AlbumInfo', params: { id: item.id } }
    case 'product': return { name: 'ProductInfo', params: { name: item.name } }
    case 'artist': return { name: 'ArtistInfo', params: { name: item.name } }
    case 'series': return { name: 'AlbumSeries', params: { seriesName: item.name } }
  }
}

// 清洗搜索高亮 HTML，仅保留 <em> 标签，转义其他 HTML
const RE_AMP = /&/g
const RE_LT = /</g
const RE_GT = />/g
const RE_EM_OPEN = /&lt;em&gt;/g
const RE_EM_CLOSE = /&lt;\/em&gt;/g

export function sanitizeHighlight(html: string): string {
  return html
    .replace(RE_AMP, '&amp;')
    .replace(RE_LT, '&lt;')
    .replace(RE_GT, '&gt;')
    .replace(RE_EM_OPEN, '<em>')
    .replace(RE_EM_CLOSE, '</em>')
}
