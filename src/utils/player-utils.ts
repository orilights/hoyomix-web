import type { AlbumInfo, PlaylistSongItem, SongListItemInfo, SongMediaResponse } from '@/types/core'
import type { PlaybackSource, SongMediaItem } from '@/types/player'

// 入队时保存入口，切页、自动续播和恢复队列都不重新推断。
export function playbackSource(path = location.pathname): PlaybackSource {
  const [, page, , detail] = path.split('/')
  if ((page === 'album' || page === 'playlist') && detail === 'music')
    return 'song'
  switch (page) {
    case '': return 'home'
    case 'albums': return 'album'
    case 'artists': return 'artist'
    case 'album':
    case 'artist':
    case 'playlist':
    case 'search':
    case 'random':
    case 'ranking':
    case 'tags':
    case 'songs':
    case 'map':
    case 'product':
      return page
    default: return 'other'
  }
}

// 媒体接口仍用 ID 关联资源，播放器只使用等级。
export function parseSongMediaResponse(response: SongMediaResponse, playableById: Map<number, number>): SongMediaItem[] {
  return response.medias.flatMap(({ quality, ...item }) => {
    const level = playableById.get(quality)
    return level === undefined ? [] : [{ ...item, level }]
  })
}

export function selectMediaUrlsWithSource(items: SongMediaItem[], targetLevel: number, preferredSource: string | null): string[] {
  // 取不高于目标的最高等级，只有更高等级时取其中最低者。
  function select(group: SongMediaItem[]) {
    const levels = group.map(item => item.level)
    const lower = levels.filter(level => level <= targetLevel)
    const best = lower.length ? Math.max(...lower) : Math.min(...levels)
    return group.filter(item => item.level === best).map(item => item.url)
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
