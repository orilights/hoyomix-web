import type { PlatformInfoMap } from './core'

export type PlaylistSongPreview = Pick<PlaylistItem, 'songId' | 'songName'>

export type PlaybackSource = 'album' | 'artist' | 'playlist' | 'search' | 'random' | 'song' | 'favorites' | 'ranking' | 'tags' | 'songs' | 'map' | 'home' | 'product' | 'other'

export interface PlaylistItem {
  playbackSource?: PlaybackSource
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

export type PlayMode = 'sequential' | 'loop' | 'single' | 'shuffle'
export type SongListPlayBehavior = 'ask' | 'replace' | 'insert-next'
export type SongQueueAddBehavior = 'ask' | 'insert-next' | 'append'
export type AudioQuality = number
export type LyricsSource = 'ncm' | 'qq'
export type PlayerBarTheme = 'follow' | 'dark'
export type MobileFullscreenLayout = 'lyrics' | 'cover'
export type FullscreenCoverShape = 'square' | 'circle' | 'vinyl'
export type FullscreenBackgroundStyle = 'default' | 'blurred-cover'

export type MediaSourceSelection = 'auto' | string

export interface SongMediaItem {
  sourceName: string
  region: string
  level: AudioQuality
  url: string
}
