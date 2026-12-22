import type { AlbumInfo, PlaylistSongItem, SongListItemInfo, SongMediaResponse } from '@/types/core'
import type { SongMediaItem } from '@/types/player'

export function parseSongMediaResponse(response: SongMediaResponse, playableIds: Set<number>): SongMediaItem[] {
  return response.medias.filter(item => playableIds.has(item.quality))
}

// 等级从高到低。先在首选源内找目标和较低档，再从最近的较高档开始尝试。
export function selectMediaUrlsWithSource(items: SongMediaItem[], quality: number, preferredSource: string | null, orderedIds: number[]): string[] {
  const index = orderedIds.indexOf(quality)
  if (index < 0)
    return []
  const order = [...orderedIds.slice(index), ...orderedIds.slice(0, index).reverse()]
  function select(group: SongMediaItem[]) {
    for (const id of order) {
      const urls = group.filter(item => item.quality === id).map(item => item.url)
      if (urls.length)
        return urls
    }
    return []
  }
  if (!preferredSource)
    return select(items)
  return [...select(items.filter(i => i.sourceName === preferredSource)), ...select(items.filter(i => i.sourceName !== preferredSource))]
}

export function buildPlaylistItem(song: SongListItemInfo, album: AlbumInfo): PlaylistSongItem {
  return {
    songId: song.id,
    maps: song.maps ?? [],
    songName: song.name,
    songDescription: song.description,
    duration: song.duration,
    albumId: album.id,
    albumName: album.name,
    platforms: song.platforms,
    albumPlatforms: album.platforms,
    albumCoverUrl: album.coverUrl,
  }
}

export function buildPlaylistFromAlbum(album: AlbumInfo): PlaylistSongItem[] {
  return album.songs.map(song => buildPlaylistItem(song, album))
}
