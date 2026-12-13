import type { PlaylistItem } from '@/types/player'
import { getCoverUrl } from './resources'

const MEDIA_SESSION_ARTWORK_SIZES = ['96px', '128px', '256px', '512px'] as const

export function updateMediaSession(song: PlaylistItem) {
  if (!('mediaSession' in navigator))
    return

  const artwork: MediaImage[] = song.albumCoverUrl
    ? [{ src: song.albumCoverUrl }]
    : MEDIA_SESSION_ARTWORK_SIZES
        .map(size => ({ src: getCoverUrl(song.albumPlatforms, size, song.albumCoverUrl), sizes: `${size.replace('px', '')}x${size.replace('px', '')}`, type: 'image/jpeg' }))
        .filter(a => a.src !== '')

  navigator.mediaSession.metadata = new MediaMetadata({
    title: song.songName,
    artist: 'HOYO-MiX',
    album: song.albumName,
    artwork: artwork.length > 0 ? artwork : undefined,
  })
}

export function clearMediaSession() {
  if (!('mediaSession' in navigator))
    return
  navigator.mediaSession.metadata = null
  navigator.mediaSession.playbackState = 'none'
  try {
    navigator.mediaSession.setPositionState()
  }
  catch {}
}

export function setMediaPlaybackState(state: MediaSessionPlaybackState) {
  if ('mediaSession' in navigator)
    navigator.mediaSession.playbackState = state
}

export function setMediaPosition(duration: number, time: number) {
  if (!('mediaSession' in navigator) || !Number.isFinite(duration) || duration <= 0 || !Number.isFinite(time))
    return
  try {
    navigator.mediaSession.setPositionState({ duration, playbackRate: 1, position: Math.max(0, Math.min(time, duration)) })
  }
  catch {} // 部分浏览器仅支持媒体控制，不支持同步进度。
}

interface PlaybackControls {
  currentSong: PlaylistItem | null
  currentTime: number
  duration: number
  isPlaying: boolean
  togglePlay: () => void
  playNext: () => void
  playPrev: () => void
  seek: (time: number) => void
}

export function configureMediaSession(controls: PlaybackControls | null) {
  if (!('mediaSession' in navigator))
    return

  const handlers = {
    play: () => {
      if (controls && !controls.isPlaying)
        controls.togglePlay()
    },
    pause: () => {
      if (controls?.isPlaying)
        controls.togglePlay()
    },
    nexttrack: () => controls?.playNext(),
    previoustrack: () => controls?.playPrev(),
    seekto: (action) => {
      if (action.seekTime != null)
        controls?.seek(action.seekTime)
    },
  } satisfies Partial<Record<MediaSessionAction, MediaSessionActionHandler>>

  for (const [action, handler] of Object.entries(handlers)) {
    try {
      navigator.mediaSession.setActionHandler(action as MediaSessionAction, controls ? handler : null)
    }
    catch {} // 部分浏览器不支持所有操作。
  }
  if (!controls) {
    clearMediaSession()
    return
  }
  if (controls.currentSong)
    updateMediaSession(controls.currentSong)
  setMediaPlaybackState(controls.currentSong ? (controls.isPlaying ? 'playing' : 'paused') : 'none')
  setMediaPosition(controls.duration, controls.currentTime)
}
