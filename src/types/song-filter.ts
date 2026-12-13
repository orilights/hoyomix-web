import type { PlaylistSongItem } from './core'

export type FilterMode = 'any' | 'all'
export interface SongFilterParams {
  name: string
  productIds: number[]
  dateFrom: string
  dateTo: string
  mapIds: number[]
  artistIds: number[]
  artistRoles: Record<number, string>
  artistMode: FilterMode
  tagIds: number[]
  tagMode: FilterMode
  sort: 'album_desc' | 'album_asc'
}
export interface SongFilterItem extends PlaylistSongItem {
  publishDate: string
}
export interface SongFilterResponse {
  total: number
  page: number
  limit: number
  items: SongFilterItem[]
}
