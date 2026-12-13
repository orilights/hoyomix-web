import type { AlbumInfo, PlaylistSongItem, SongListItemInfo, SongMediaResponse } from '@/types/core'
import type { AudioQuality, SongMediaItem } from '@/types/player'
import { audioQualityOptions, getQualityKey } from '@/constants'

// 标准音质使用 Ogg Opus，旧内核可能只支持其他容器中的 Opus。
let supportsOggOpus: boolean | undefined
export function canPlayQuality(quality: number): boolean {
  if (quality !== 1)
    return true
  supportsOggOpus ??= !!document.createElement('audio').canPlayType('audio/ogg; codecs="opus"')
  return supportsOggOpus
}

// 将服务端返回的媒体信息映射为播放器内部结构
export function parseSongMediaResponse(response: SongMediaResponse): SongMediaItem[] {
  return response.medias.filter(item => canPlayQuality(item.quality)).map(item => ({
    sourceName: item.sourceName,
    region: item.region,
    quality: item.quality as AudioQuality,
    url: item.url,
  }))
}

// 根据目标音质选择 URL 列表，优先降级、其次升级
function selectMediaUrls(items: SongMediaItem[], quality: AudioQuality): string[] {
  const targetKey = getQualityKey(quality)
  const matched = items.filter(i => getQualityKey(i.quality) === targetKey).map(i => i.url)
  if (matched.length > 0)
    return matched

  // 按值排序的所有音质选项
  const sorted = [...audioQualityOptions].sort((a, b) => b.value - a.value)

  // 降级：找值更低的可用音质
  const lowerOptions = sorted.filter(o => o.value < quality)
  for (const opt of lowerOptions) {
    const urls = items.filter(i => getQualityKey(i.quality) === opt.key).map(i => i.url)
    if (urls.length > 0)
      return urls
  }

  // 升级：找值更高的可用音质
  const higherOptions = sorted.filter(o => o.value > quality).reverse()
  for (const opt of higherOptions) {
    const urls = items.filter(i => getQualityKey(i.quality) === opt.key).map(i => i.url)
    if (urls.length > 0)
      return urls
  }

  return []
}

export function selectMediaUrlsWithSource(
  items: SongMediaItem[],
  quality: AudioQuality,
  preferredSource: string | null,
): string[] {
  if (!preferredSource)
    return selectMediaUrls(items, quality)

  const preferred = items.filter(i => i.sourceName === preferredSource)
  const others = items.filter(i => i.sourceName !== preferredSource)

  return [...selectMediaUrls(preferred, quality), ...selectMediaUrls(others, quality)]
}

// 获取 media 列表中可用的音质集合
export function getAvailableQualities(items: SongMediaItem[]): Set<AudioQuality> {
  const result = new Set<AudioQuality>()
  for (const opt of audioQualityOptions) {
    if (items.some(i => getQualityKey(i.quality) === opt.key))
      result.add(opt.value)
  }
  return result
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
