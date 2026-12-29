import type { ArtistProfile, LyricProvider } from '@/types/core'
import type { SongTagSongsParams } from '@/types/song-tag'
import type { VideoFilter, VideoSource } from '@/types/tag'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { addAlbumFavoriteApi, getAlbumFavoritesApi, getAlbumInfoApi, getAlbumListApi, getArtistInfoApi, getArtistNameByAliasApi, getArtistsApi, getCreditInfoApi, getLyricsApi, getSongInfoApi, getVideosApi, getVideoSourcesApi, getWordLyricsApi, removeAlbumFavoriteApi, submitArtistProfileApi } from '@/api/music'
import { getVideoUrlApi } from '@/api/news'
import { getAllSongTagSongsApi, getSongLyricLanguagesApi, getSongTagApi, getSongTagsApi, getSongTagSongsApi } from '@/api/song-tags'
import { LocalizedError } from '@/i18n/error'
import { useAuthStore } from '@/store/auth'
import { useMainStore } from '@/store/main'
import { NotFoundError } from '@/utils/fetch'

export function useAlbumFavoritesQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['albumFavorites', auth.user?.id ?? null]),
    queryFn: async ({ queryKey }) => {
      const userId = queryKey[1]
      const result = await getAlbumFavoritesApi()
      return { ...result, userId }
    },
    enabled: computed(() => !auth.isPending && auth.isLoggedIn),
  })
}

export function useAlbumFavoriteMutation() {
  const auth = useAuthStore()
  const store = useMainStore()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ albumId, favorite }: { albumId: number, favorite: boolean }) => favorite ? addAlbumFavoriteApi(albumId) : removeAlbumFavoriteApi(albumId),
    onMutate: async ({ albumId, favorite }) => {
      const userId = auth.user?.id
      const revision = store.favoritesRevision
      await client.cancelQueries({ queryKey: ['albumFavorites', userId] })
      if (revision !== store.favoritesRevision || userId !== auth.user?.id)
        throw new LocalizedError('queries.your_signin_status_changed_please_try_again')
      const wasFavorited = store.favoriteAlbumIds.includes(albumId)
      store.pendingAlbumFavorites.push(albumId)
      store.favoriteAlbumIds = store.favoriteAlbumIds.filter(id => id !== albumId)
      if (favorite)
        store.favoriteAlbumIds.push(albumId)
      return { userId, revision, wasFavorited }
    },
    onError: (_error, { albumId }, context) => {
      if (!context || context.revision !== store.favoritesRevision)
        return
      store.favoriteAlbumIds = store.favoriteAlbumIds.filter(id => id !== albumId)
      if (context.wasFavorited)
        store.favoriteAlbumIds.push(albumId)
    },
    onSettled: (_data, _error, { albumId }, context) => {
      if (!context || context.revision !== store.favoritesRevision)
        return
      store.pendingAlbumFavorites = store.pendingAlbumFavorites.filter(id => id !== albumId)
      if (!store.pendingAlbumFavorites.length)
        return client.invalidateQueries({ queryKey: ['albumFavorites', context.userId] })
    },
  })
}

export function useAlbumListQuery() {
  return useQuery({
    queryKey: ['albumList'],
    queryFn: () => getAlbumListApi(),
    staleTime: 1000 * 60 * 10,
  })
}

export function useAlbumInfoQuery(albumId: Ref<number | null>) {
  return useQuery({
    queryKey: computed(() => ['albumInfo', albumId.value]),
    queryFn: () => getAlbumInfoApi(albumId.value!),
    enabled: computed(() => !!albumId.value),
  })
}

export function songInfoOptions(songId: number) {
  return {
    queryKey: ['songInfo', songId],
    queryFn: () => getSongInfoApi(songId),
  }
}

export function useSongInfoQuery(songId: Ref<number | null>) {
  return useQuery(computed(() => ({
    ...songInfoOptions(songId.value!),
    enabled: !!songId.value,
  })))
}

export function useArtistOverviewQuery() {
  return useQuery({
    queryKey: ['artists'],
    queryFn: getArtistsApi,
  })
}

export function useArtistProfileMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, changes }: { id: number, name: string, changes: Partial<ArtistProfile> }) => submitArtistProfileApi(id, changes),
    onSuccess(result, { id, name, changes }) {
      void client.invalidateQueries({ queryKey: ['editRequests'] })
      if (result.directApproved) {
        if (changes.name) {
          void client.invalidateQueries({ queryKey: ['artistInfo', name], refetchType: 'none' })
          void client.invalidateQueries({ queryKey: ['artistInfo', changes.name] })
          for (const key of ['artists', 'artistNameByAlias', 'creditInfo', 'search', 'searchPage'])
            void client.invalidateQueries({ queryKey: [key] })
        }
        else {
          void client.invalidateQueries({ queryKey: ['artistInfo', name] })
        }
        void client.invalidateQueries({ queryKey: ['contributions', 'artist', id] })
        void client.invalidateQueries({ queryKey: ['contributionRanking'] })
      }
    },
  })
}

export function useArtistInfoQuery(name: Ref<string | null>) {
  return useQuery({
    queryKey: computed(() => ['artistInfo', name.value]),
    queryFn: () => getArtistInfoApi(name.value!),
    enabled: computed(() => !!name.value),
  })
}

export function useArtistNameByAliasQuery(alias: Ref<string | null>) {
  return useQuery({
    queryKey: computed(() => ['artistNameByAlias', alias.value]),
    queryFn: () => getArtistNameByAliasApi(alias.value!),
    enabled: computed(() => !!alias.value),
    retry: (failureCount, error) => !(error instanceof NotFoundError) && failureCount < 1,
  })
}

export function useCreditInfoQuery(
  id: Ref<number | string | null>,
  type: Ref<'album' | 'song' | 'product'>,
) {
  return useQuery({
    queryKey: computed(() => ['creditInfo', id.value, type.value]),
    queryFn: () => getCreditInfoApi(id.value!, type.value),
    enabled: computed(() => !!id.value),
  })
}

export function useLyricsQuery(
  provider: Ref<LyricProvider | null>,
  songId: Ref<number | null>,
) {
  return useQuery({
    queryKey: computed(() => ['lyrics', provider.value, songId.value]),
    queryFn: () => getLyricsApi(provider.value!, songId.value!),
    enabled: computed(() => !!provider.value && !!songId.value),
    staleTime: 1000 * 60 * 30,
  })
}

export function useWordLyricsQuery(songId: Ref<number | null>) {
  return useQuery({
    queryKey: computed(() => ['wordLyrics', songId.value]),
    queryFn: () => getWordLyricsApi(songId.value!),
    enabled: computed(() => songId.value !== null),
    staleTime: 1000 * 60 * 30,
    retry: false,
  })
}

export function useSongTagsQuery(enabled: Ref<boolean> = ref(true)) {
  return useQuery({ queryKey: ['songTags'], queryFn: getSongTagsApi, enabled })
}
export function useSongLyricLanguagesQuery(songId: Ref<number>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => ['songLyricLanguages', songId.value]),
    queryFn: () => getSongLyricLanguagesApi(songId.value),
    enabled: computed(() => enabled.value && songId.value > 0),
  })
}
export function useSongTagQuery(code: Ref<string>) {
  return useQuery({ queryKey: computed(() => ['songTag', code.value]), queryFn: () => getSongTagApi(code.value) })
}
export function useSongTagSongsQuery(code: Ref<string>, params: Ref<SongTagSongsParams>) {
  return useQuery({ queryKey: computed(() => ['songTagSongs', code.value, params.value]), queryFn: () => getSongTagSongsApi(code.value, params.value) })
}
export function useSongTagPlaybackQuery() {
  return useMutation({
    mutationFn: ({ code, ...params }: Omit<SongTagSongsParams, 'page'> & { code: string }) => getAllSongTagSongsApi(code, params),
  })
}

export function useVideoUrlQuery(source: Ref<VideoSource>) {
  return useQuery({
    queryKey: computed(() => ['videoUrl', source.value] as const),
    queryFn: ({ queryKey }) => getVideoUrlApi(queryKey[1]),
    enabled: computed(() => source.value.source !== 'bilibili'),
    refetchOnReconnect: false,
  })
}

export function useVideoSourcesQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['videoSources', auth.user?.id]),
    queryFn: getVideoSourcesApi,
    enabled: computed(() => auth.isLoggedIn),
  })
}

export function useVideosQuery(filter: Ref<VideoFilter>, enabled: Ref<boolean>) {
  const auth = useAuthStore()
  return useInfiniteQuery({
    queryKey: computed(() => ['videos', auth.user?.id, filter.value] as const),
    queryFn: ({ queryKey, pageParam }) => getVideosApi(queryKey[2], pageParam),
    enabled: computed(() => enabled.value && auth.isLoggedIn),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => last.items.length && pages.length * 20 < last.total ? pages.length + 1 : undefined,
  })
}
