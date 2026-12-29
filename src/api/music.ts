import type { AlbumInfo, AlbumListItemInfo, AppConfigResponse, ArtistInfo, ArtistOverviewItem, ArtistProfile, ArtistTypeInfo, ContributionInfo, ContributionRankingPeriod, ContributionRankingResponse, EditRequestResponse, LyricProvider, MapSongsParams, MapSongsResponse, MapSongsSort, MapTreeNode, PlaylistCollectionDetail, PlaylistCollectionFields, PlaylistCollectionSummary, PlaylistCollectionUpdate, PlaylistCreateData, PlaylistDetail, PlaylistListItem, PlaylistListResponse, PlaylistReview, PlaylistSongItem, PlaylistsQueryParams, RandomPlaylistParams, RankingPeriod, RankingResponse, SongCreditsChange, SongInfo, SongInfoChange, SongLyricInfo, SongMapsChange, SongMediaResponse, SongTagsChange } from '@/types/core'

import type { EditRequestDetail, EditRequestList, EditRequestParams, EditResourceType } from '@/types/edit-request'

import type { SearchPageResponse, SearchResponse, SearchType } from '@/types/search'

import type { SongFilterParams, SongFilterResponse } from '@/types/song-filter'
import type { LibraryVideo, VideoFilter, VideoLibrarySource } from '@/types/tag'
import { apiBase } from '@/constants'
import { fetchJson, fetchJsonMutation, NotFoundError } from '@/utils/fetch'
import { songFilterQuery } from '@/utils/song-filter'
import { isWordLyrics } from '@/utils/word-lyrics'

export function getVideoSourcesApi() {
  return fetchJson<{ items: VideoLibrarySource[] }>(`${apiBase}/videos/sources`)
}

export function getVideosApi(filter: VideoFilter, page: number) {
  const query = new URLSearchParams({ ...filter, page: String(page), limit: '20' })
  return fetchJson<{ items: LibraryVideo[], total: number }>(`${apiBase}/videos/list?${query}`)
}

export function getAlbumListApi() {
  return fetchJson<AlbumListItemInfo[]>(`${apiBase}/albums`)
}

export function getAlbumInfoApi(albumId: number) {
  return fetchJson<AlbumInfo>(`${apiBase}/albums/${albumId}`)
}

export function getFilteredSongsApi(filter: SongFilterParams, page: number) {
  const query = new URLSearchParams(songFilterQuery(filter, page))
  return fetchJson<SongFilterResponse>(`${apiBase}/songs/filter?${query}`)
}

export function getFilteredSongsPlaybackApi(filter: SongFilterParams) {
  const query = new URLSearchParams(songFilterQuery(filter))
  return fetchJson<{ songs: PlaylistSongItem[] }>(`${apiBase}/songs/filter/playback?${query}`)
}

export function getSongInfoApi(songId: number) {
  return fetchJson<SongInfo>(`${apiBase}/songs/${songId}`)
}

export function getMyEditRequestsApi(params: EditRequestParams) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined)
      query.set(key, String(value))
  }
  return fetchJson<EditRequestList>(`${apiBase}/edit-requests/me?${query}`)
}

export function getEditRequestApi(id: number) {
  return fetchJson<EditRequestDetail>(`${apiBase}/edit-requests/${id}`)
}

export function cancelEditRequestApi(id: number) {
  return fetchJsonMutation<void>(`${apiBase}/edit-requests/${id}`, 'DELETE')
}

export function getMapTreeApi(game: string, withSongCounts = false) {
  const query = new URLSearchParams({ game })
  if (withSongCounts)
    query.set('withSongCounts', 'true')
  return fetchJson<MapTreeNode[]>(`${apiBase}/maps?${query}`)
}

export function getMapSongsApi(id: number, params: MapSongsParams) {
  const query = new URLSearchParams({ game: params.game, includeChildren: String(params.includeChildren), page: String(params.page), limit: '50', sort: params.sort })
  return fetchJson<MapSongsResponse>(`${apiBase}/maps/${id}/songs?${query}`)
}

export function getMapPlaybackApi(id: number, game: string, includeChildren: boolean, sort: MapSongsSort) {
  const query = new URLSearchParams({ game, includeChildren: String(includeChildren), sort })
  return fetchJson<{ songs: PlaylistSongItem[] }>(`${apiBase}/maps/${id}/songs/playback?${query}`)
}

export function submitArtistProfileApi(resourceId: number, changes: Partial<ArtistProfile>) {
  return fetchJsonMutation<EditRequestResponse>(`${apiBase}/edit-requests`, 'POST', {
    resourceType: 'artist',
    resourceId,
    changes,
  })
}

export function submitSongRegionEditApi(songId: number, maps: SongMapsChange) {
  return fetchJsonMutation<EditRequestResponse>(`${apiBase}/edit-requests`, 'POST', {
    resourceType: 'song',
    resourceId: songId,
    changes: { maps },
  })
}

export function submitSongTagsEditApi(songId: number, tags: SongTagsChange) {
  return fetchJsonMutation<EditRequestResponse>(`${apiBase}/edit-requests`, 'POST', {
    resourceType: 'song',
    resourceId: songId,
    changes: { tags },
  })
}

export function submitSongInfoEditApi(songId: number, changes: SongInfoChange) {
  return fetchJsonMutation<EditRequestResponse>(`${apiBase}/edit-requests`, 'POST', {
    resourceType: 'song',
    resourceId: songId,
    changes,
  })
}

export function submitSongCreditsEditApi(songId: number, credits: SongCreditsChange) {
  return fetchJsonMutation<EditRequestResponse>(`${apiBase}/edit-requests`, 'POST', {
    resourceType: 'song',
    resourceId: songId,
    changes: { credits },
  })
}

export async function getCreditInfoApi(id: number | string, type: 'album' | 'song' | 'product'): Promise<ArtistTypeInfo> {
  const paths: Record<string, string> = { album: 'albums', song: 'songs', product: 'products' }
  try {
    return await fetchJson<ArtistTypeInfo>(`${apiBase}/credits/${paths[type]}/${id}`)
  }
  catch (error) {
    if (error instanceof NotFoundError)
      return {}
    throw error
  }
}

export function getArtistsApi() {
  return fetchJson<ArtistOverviewItem[]>(`${apiBase}/artists`)
}

export function getArtistInfoApi(artistName: string) {
  return fetchJson<ArtistInfo>(`${apiBase}/artists/${encodeURIComponent(artistName)}`)
}

export function getArtistNameByAliasApi(alias: string) {
  return fetchJson<{ name: string }>(`${apiBase}/artists/resolve-alias?${new URLSearchParams({ alias })}`)
}

export function getLyricsApi(provider: LyricProvider, songId: number | string) {
  return fetchJson<SongLyricInfo>(`${apiBase}/lyrics?provider=${provider}&songId=${songId}`)
}

export async function getWordLyricsApi(songId: number) {
  const data = await fetchJson<{ songId: number, lyrics: unknown }>(`${apiBase}/songs/${songId}/word-lyrics`)
  return { songId: data.songId, lyrics: isWordLyrics(data.lyrics) ? data.lyrics : null }
}

export function getSongMediaApi(songId: number | string) {
  return fetchJson<SongMediaResponse>(`${apiBase}/song/${songId}/media`)
}

export function fetchAppConfig() {
  return fetchJson<AppConfigResponse>(`${apiBase}/app-config`, false)
}

export function getSearchApi(q: string, type?: string, limit?: number) {
  const params = new URLSearchParams({ q })
  if (type)
    params.set('type', type)
  if (limit)
    params.set('limit', String(limit))
  return fetchJson<SearchResponse>(`${apiBase}/search?${params}`)
}

export function getSearchPageApi(q: string, type: SearchType | undefined, page: number, limit = 20) {
  const params = new URLSearchParams({ q, page: String(page), limit: String(limit) })
  if (type)
    params.set('type', type)
  return fetchJson<SearchPageResponse>(`${apiBase}/search?${params}`)
}

export function getAlbumsByTagApi(tagType: string, tagName: string) {
  return fetchJson<AlbumListItemInfo[]>(`${apiBase}/tags/${tagType}/${encodeURIComponent(tagName)}/albums`)
}

export function getPublicPlaylistsApi(params?: PlaylistsQueryParams) {
  const query = new URLSearchParams()
  if (params?.page)
    query.set('page', String(params.page))
  if (params?.limit)
    query.set('limit', String(params.limit))
  if (params?.name)
    query.set('name', params.name)
  if (params?.userId)
    query.set('userId', params.userId)
  if (params?.sort)
    query.set('sort', params.sort)
  const qs = query.toString()
  return fetchJson<PlaylistListResponse>(`${apiBase}/playlists/public${qs ? `?${qs}` : ''}`)
}

export function getMyPlaylistsApi() {
  return fetchJson<PlaylistListItem[]>(`${apiBase}/playlists/me`)
}

export function getPlaylistCollectionsApi() {
  return fetchJson<PlaylistCollectionSummary[]>(`${apiBase}/playlist-collections`)
}

export function getPlaylistCollectionApi(id: string) {
  return fetchJson<PlaylistCollectionDetail>(`${apiBase}/playlist-collections/${encodeURIComponent(id)}`)
}

export function createPlaylistCollectionApi(data: PlaylistCollectionFields) {
  return fetchJsonMutation<PlaylistCollectionDetail>(`${apiBase}/playlist-collections`, 'POST', data)
}

export function updatePlaylistCollectionApi(id: string, data: PlaylistCollectionUpdate) {
  return fetchJsonMutation<PlaylistCollectionDetail>(`${apiBase}/playlist-collections/${encodeURIComponent(id)}`, 'PUT', data)
}

export function deletePlaylistCollectionApi(id: string) {
  return fetchJsonMutation<void>(`${apiBase}/playlist-collections/${encodeURIComponent(id)}`, 'DELETE')
}

export function getPlaylistDetailApi(id: string) {
  return fetchJson<PlaylistDetail>(`${apiBase}/playlists/${id}`)
}

export function createPlaylistApi(data: PlaylistCreateData) {
  return fetchJsonMutation<PlaylistListItem>(`${apiBase}/playlists`, 'POST', data)
}

export function updatePlaylistApi(id: string, data: Partial<PlaylistCreateData>) {
  return fetchJsonMutation<PlaylistListItem>(`${apiBase}/playlists/${id}`, 'PUT', data)
}

export function deletePlaylistApi(id: string) {
  return fetchJsonMutation<void>(`${apiBase}/playlists/${id}`, 'DELETE')
}

export function updatePlaylistSongsApi(id: string, songIds: number[]) {
  return fetchJsonMutation<{ count: number }>(`${apiBase}/playlists/${id}/songs`, 'PUT', { songIds })
}

export function getPlaylistReviewApi(id: string) {
  return fetchJson<PlaylistReview>(`${apiBase}/playlists/${id}/review`)
}

export function cancelPlaylistReviewApi(id: string) {
  return fetchJsonMutation<void>(`${apiBase}/playlists/${id}/review`, 'DELETE')
}

export function getRandomPlaylistApi(params?: RandomPlaylistParams) {
  const query = new URLSearchParams()
  if (params?.limit)
    query.set('limit', String(params.limit))
  if (params?.minDuration !== undefined)
    query.set('minDuration', String(params.minDuration))
  if (params?.products?.length)
    query.set('products', params.products.join(','))
  if (params?.albums?.length)
    query.set('albums', params.albums.join(','))
  if (params?.excludeAlbums?.length)
    query.set('excludeAlbums', params.excludeAlbums.join(','))
  if (params?.excludeInstrumental)
    query.set('excludeInstrumental', 'true')
  if (params?.dateFrom)
    query.set('dateFrom', params.dateFrom)
  if (params?.dateTo)
    query.set('dateTo', params.dateTo)
  const qs = query.toString()
  return fetchJson<PlaylistSongItem[]>(`${apiBase}/random-playlist${qs ? `?${qs}` : ''}`)
}

export function getAllFavoritesApi() {
  return fetchJson<{ songIds: number[] }>(`${apiBase}/favorites`)
}

export function getAlbumFavoritesApi() {
  return fetchJson<{ albumIds: number[] }>(`${apiBase}/album-favorites`)
}

export function addAlbumFavoriteApi(albumId: number) {
  return fetchJsonMutation<{ ok: boolean }>(`${apiBase}/albums/${albumId}/favorite`, 'POST')
}

export function removeAlbumFavoriteApi(albumId: number) {
  return fetchJsonMutation<{ ok: boolean }>(`${apiBase}/albums/${albumId}/favorite`, 'DELETE')
}

export function addFavoriteApi(songId: number) {
  return fetchJsonMutation<{ ok: boolean }>(`${apiBase}/favorites/${songId}`, 'POST')
}

export function removeFavoriteApi(songId: number) {
  return fetchJsonMutation<{ ok: boolean }>(`${apiBase}/favorites/${songId}`, 'DELETE')
}

export function getFavoritePlaylistsApi() {
  return fetchJson<{ items: PlaylistListItem[] }>(`${apiBase}/playlists/favorites`)
}

export function addPlaylistFavoriteApi(id: string) {
  return fetchJsonMutation<{ ok: boolean }>(`${apiBase}/playlists/${id}/favorite`, 'POST')
}

export function removePlaylistFavoriteApi(id: string) {
  return fetchJsonMutation<{ ok: boolean }>(`${apiBase}/playlists/${id}/favorite`, 'DELETE')
}

export function getRankingApi(period: RankingPeriod, date?: string, productId?: number) {
  const params = new URLSearchParams({ period })
  if (date && period !== 'all')
    params.set('date', date)
  if (productId !== undefined)
    params.set('productId', String(productId))
  return fetchJson<RankingResponse>(`${apiBase}/ranking?${params}`)
}

export function getContributionsApi(id: number, type: EditResourceType) {
  return fetchJson<ContributionInfo>(`${apiBase}/${type}s/${id}/contributions`)
}

export function getContributionRankingApi(period: ContributionRankingPeriod) {
  return fetchJson<ContributionRankingResponse>(`${apiBase}/contributions/ranking?${new URLSearchParams({ period })}`)
}
