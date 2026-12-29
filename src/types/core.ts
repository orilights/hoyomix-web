import type { SongAnalysis } from './song-analysis'
import type { SongTag } from './song-tag'

export type ContributionRankingPeriod = '30d' | '365d' | 'all'

export interface ContributionRankingResponse {
  period: ContributionRankingPeriod
  startAt: string | null
  endAt: string
  items: { rank: number, userId: string, username: string, count: number }[]
}

export interface ContributionInfo {
  total: number
  items: { id: number, username: string, summary: string, detail: string, createdAt: string }[]
}

export interface AlbumInfo {
  coverUrl?: string | null
  id: number
  name: string
  description: string
  productName: string
  publishDate: string
  platforms: PlatformInfoMap
  tags: TagInfo[]
  songs: SongListItemInfo[]
  totalDuration: string
}

export interface SongMapInfo {
  id: number
  path: string[]
  pathIds: number[]
  game: string
  note?: string | null
}

interface MapSongItem extends PlaylistSongItem {
  matchedRegions: { id: number, path: string[], note: string | null }[]
}

export interface MapSongsResponse {
  total: number
  page: number
  limit: number
  items: MapSongItem[]
}

export interface SongInfo {
  albumId?: number
  aiAnalysis?: SongAnalysis | null
  songTags: SongTag[]
  id: number
  descriptionFull: string
  tags: TagInfo[]
  maps?: SongMapInfo[]
}

/** 地图树节点（GET /maps 返回的嵌套结构） */
export interface MapTreeNode {
  id: number
  name: string
  children: MapTreeNode[]
  /** 包含全部子地区的去重歌曲数，仅计数查询返回。 */
  songCount?: number
}

/** 歌曲地图（地区）关联的增量变更 */
export interface SongMapsChange {
  update?: { mapId: number, note: string | null }[]
  add?: { mapId: number, note?: string | null }[]
  remove?: { mapId: number }[]
}

/** 歌曲标签（如视频）的增量变更 */
export interface SongTagsChange {
  add?: { tagType: string, tagName: string, tagData?: string }[]
  remove?: { tagType: string, tagName: string }[]
}

/** 歌曲基础信息（名称/简短描述/完整描述）的变更 */
export interface SongInfoChange {
  name?: string
  description?: string
  descriptionFull?: string
}

/** 歌曲制作人员关联的增量变更 */
export interface SongCreditsChange {
  add?: { role: string, name: string }[]
  remove?: { role: string, name: string }[]
}

/** 提交编辑申请响应（普通用户待审核 ｜ 管理员直接生效） */
export type EditRequestResponse
  = | { directApproved: true, requestId: number, contributionId: number }
    | { directApproved?: undefined, id: number, status: string }

export interface ArtistProfile {
  name: string
  displayAlias: string[]
  description: string
}

export interface ArtistInfo extends ArtistProfile {
  id: number
  alias: string[]
  isHoyomix: boolean
  isFormerHoyomix: boolean
  songs: {
    id: number
    name: string
    albumId: number
    albumName: string
    albumIndex: number
    productName: string
    roles: string[]
  }[]
  albums: {
    id: number
    name: string
    productName: string
  }[]
  products: string[]
}

export interface TagInfo {
  tagType: string
  tagName: string
  tagData?: any
}

export interface ProductListItemInfo {
  productId: number
  name: string
  alias: string
  tags: TagInfo[]
}

export type AlbumListItemInfo = Omit<AlbumInfo, 'songs'> & {
  songCount: number
}

export interface SongListItemInfo {
  maps?: SongMapInfo[]
  id: number
  name: string
  description: string
  disc: string
  track: number
  duration: string
  platforms: PlatformInfoMap
}

export type LyricProvider = 'ncm' | 'qq' | 'manual'

export interface SongLyricInfo {
  songId: number
  provider: LyricProvider
  content: string
  translation: string | null
}

export interface ArtistOverviewItem {
  id: number
  name: string
  alias: string[]
  isHoyomix: boolean
  isFormerHoyomix: boolean
  roles: string[]
  products: string[]
  songCount: number
}

export interface ArtistTypeInfo {
  [typeName: string]: {
    name: string
    alias: string[]
    isHoyomix: boolean
    songCount: number
    songs: { id: number, name: string }[]
  }[]
}

export interface PlatformInfo {
  id: string
  name: string
}

export interface PlatformInfoMap {
  qq?: PlatformInfo
  ncm?: PlatformInfo
}

export interface MediaSourceConfig {
  name: string
  region: string
  baseUrl: string
  priority: number
  supportedQualities: number[]
}

export type AudioNames = Record<'zh-CN' | 'zh-TW' | 'en', string>

export interface QualityConfig {
  id: number
  level: number
  names: AudioNames
  description: string
  mimeType: string
}

export interface AppConfigResponse {
  features?: { playStats?: boolean }
  qualities: QualityConfig[]
  defaultQualityLevel: number | null
  regions: { value: string, names: AudioNames, color: string }[]
  sources: MediaSourceConfig[]
  products: ProductListItemInfo[]
}

export interface SongMediaItemResponse {
  sourceName: string
  region: string
  quality: number
  url: string
}

export interface SongLoudness {
  integratedLufs: number
  truePeakDb: number
}

export interface SongMediaResponse {
  loudness?: SongLoudness | null
  medias: SongMediaItemResponse[]
}

type PlaylistReviewStatus = 'none' | 'pending' | 'approved' | 'rejected'

export interface PlaylistReview {
  id: number
  playlistId: string
  type: 'make_public' | 'update_info'
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  snapshotBefore: { name: string, description: string, isPublic: boolean }
  snapshotAfter: { name: string, description: string, isPublic: boolean }
  reason: string
  createdAt: string
  updatedAt: string
}

export interface PlaylistListItem {
  id: string
  name: string
  description: string | null
  coverAlbumId: number | null
  isPublic: boolean
  type?: string
  reviewStatus: PlaylistReviewStatus
  userId: string
  createdAt: string
  updatedAt: string
  songCount: number
}

export interface PlaylistSongItem {
  maps?: SongMapInfo[]
  songId: number
  songName: string
  songDescription: string
  duration: string
  albumId: number
  albumName: string
  platforms: PlatformInfoMap
  albumPlatforms: PlatformInfoMap
  albumCoverUrl?: string | null
}

export interface PlaylistDetail extends Omit<PlaylistListItem, 'songCount'> {
  username: string
  songCount: number
  songs: PlaylistSongItem[]
}

export interface PlaylistListResponse {
  total: number
  page: number
  limit: number
  items: PlaylistListItem[]
}

export interface PlaylistCollectionFields {
  name: string
  description: string
  coverAlbumId: number | null
}

export interface PlaylistCollectionSummary extends PlaylistCollectionFields {
  id: string
  createdAt: string
  updatedAt: string
  itemCount: number
}

export type PlaylistCollectionItem
  = | { playlistId: string, status: 'available', playlist: Pick<PlaylistListItem, 'id' | 'name' | 'coverAlbumId'> }
    | { playlistId: string, status: 'unavailable' }

export interface PlaylistCollectionDetail extends PlaylistCollectionSummary {
  version: number
  items: PlaylistCollectionItem[]
}

export interface PlaylistCollectionUpdate extends PlaylistCollectionFields {
  version: number
  playlistIds: string[]
}

export type MapSongsSort = 'region' | 'album_asc' | 'album_desc'

export interface MapSongsParams {
  game: string
  includeChildren: boolean
  page: number
  sort: MapSongsSort
}

export interface PlaylistCreateData {
  name: string
  description?: string
  coverAlbumId?: number | null
  isPublic?: boolean
}

export interface PlaylistsQueryParams {
  page?: number
  limit?: number
  name?: string
  userId?: string
  sort?: 'asc' | 'desc'
}

export interface RandomPlaylistParams {
  minDuration?: number
  limit?: number
  products?: string[]
  albums?: number[]
  excludeAlbums?: number[]
  excludeInstrumental?: boolean
  dateFrom?: string
  dateTo?: string
}

export type RankingPeriod = '1d' | '7d' | '30d' | '365d' | 'all'

export interface RankingResponse {
  date: string | null
  songs: PlaylistSongItem[]
}

export interface SongLyricLanguages {
  songId: number
  type: '纯音乐' | '存在歌词' | '无法判断' | '平台判断不一致'
  languages: string[]
}
