import type { AlbumInfo, PlaylistDetail } from '@/types/core'

export function useSongDetailNavigation(
  musicId: Ref<number>,
  album: Ref<AlbumInfo | undefined>,
  playlist: Ref<PlaylistDetail | undefined>,
  playlistId: Ref<string | null>,
) {
  const router = useRouter()
  const index = computed(() => playlistId.value !== null
    ? playlist.value?.songs.findIndex(song => song.songId === musicId.value) ?? -1
    : album.value?.songs.findIndex(song => song.id === musicId.value) ?? -1)

  function adjacent(offset: number) {
    if (index.value < 0)
      return null
    const target = index.value + offset
    if (playlistId.value !== null) {
      const song = playlist.value?.songs[target]
      return song ? { name: 'PlaylistMusicInfo', params: { playlistId: playlistId.value, musicId: song.songId } } : null
    }
    const song = album.value?.songs[target]
    return song && album.value ? { name: 'MusicInfo', params: { albumId: album.value.id, musicId: song.id } } : null
  }

  const previous = computed(() => adjacent(-1))
  const next = computed(() => adjacent(1))
  return {
    hasPrev: computed(() => !!previous.value),
    hasNext: computed(() => !!next.value),
    goPrevMusic: () => previous.value && router.push(previous.value),
    goNextMusic: () => next.value && router.push(next.value),
  }
}
