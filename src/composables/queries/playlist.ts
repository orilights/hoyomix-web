import type { PlaylistCollectionFields, PlaylistCollectionUpdate, PlaylistsQueryParams, RandomPlaylistParams } from '@/types/core'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { createPlaylistCollectionApi, deletePlaylistCollectionApi, getFavoritePlaylistsApi, getMyPlaylistsApi, getPlaylistCollectionApi, getPlaylistCollectionsApi, getPlaylistDetailApi, getPlaylistReviewApi, getPublicPlaylistsApi, getRandomPlaylistApi, updatePlaylistCollectionApi, updatePlaylistSongsApi } from '@/api/music'
import { useAuthStore } from '@/store/auth'

export function useSavePlaylistOrderQuery() {
  return useMutation({
    mutationFn: ({ id, songIds }: { id: string, songIds: number[] }) => updatePlaylistSongsApi(id, songIds),
  })
}

export function useRandomPlaylistQuery() {
  return useMutation({
    mutationFn: (params: RandomPlaylistParams) => getRandomPlaylistApi(params),
  })
}

export function usePublicPlaylistsQuery(params: Ref<PlaylistsQueryParams>, enabled = ref(true)) {
  return useQuery({
    queryKey: computed(() => ['playlists', params.value]),
    queryFn: () => getPublicPlaylistsApi(params.value),
    enabled,
    staleTime: 1000 * 30,
  })
}

export function usePlaylistCollectionsQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['playlistCollections', auth.user?.id]),
    queryFn: getPlaylistCollectionsApi,
    enabled: computed(() => auth.isLoggedIn && !auth.isPending),
    staleTime: 0,
  })
}

export function usePlaylistCollectionQuery(id: Ref<string>) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['playlistCollection', auth.user?.id, id.value] as const),
    queryFn: ({ queryKey: [, , collectionId] }) => getPlaylistCollectionApi(collectionId),
    enabled: computed(() => auth.isLoggedIn && !auth.isPending && !!id.value),
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
}

export function useCreatePlaylistCollection() {
  return useMutation({
    mutationFn: (data: PlaylistCollectionFields) => createPlaylistCollectionApi(data),
  })
}

export function useUpdatePlaylistCollection() {
  return useMutation({
    mutationFn: ({ id, data }: { id: string, data: PlaylistCollectionUpdate }) => updatePlaylistCollectionApi(id, data),
  })
}

export function useDeletePlaylistCollection() {
  return useMutation({ mutationFn: deletePlaylistCollectionApi })
}

export function useMyPlaylistsQuery(enabled: Ref<boolean> = ref(true)) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['myPlaylists', auth.user?.id ?? null]),
    queryFn: () => getMyPlaylistsApi(),
    enabled: computed(() => auth.isLoggedIn && enabled.value),
    staleTime: 0,
  })
}

export function useFavoritePlaylistsQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['favoritePlaylists', auth.user?.id ?? null]),
    queryFn: () => getFavoritePlaylistsApi().then(res => res.items),
    enabled: computed(() => auth.isLoggedIn),
    staleTime: 0,
  })
}

export function usePlaylistDetailQuery(id: Ref<string | null>) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['playlistDetail', id.value, auth.user?.id ?? null]),
    queryFn: () => getPlaylistDetailApi(id.value!),
    enabled: computed(() => !!id.value && !auth.isPending),
    refetchOnMount: 'always',
  })
}

export function usePlaylistReviewQuery(id: Ref<string>, enabled: Ref<boolean>) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['playlistReview', id.value, auth.user?.id ?? null]),
    queryFn: () => getPlaylistReviewApi(id.value),
    enabled: computed(() => enabled.value && auth.isLoggedIn && !auth.isPending),
    staleTime: 1000 * 60 * 5,
  })
}
