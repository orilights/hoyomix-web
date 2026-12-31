import type { PlaylistDetail, PlaylistSongItem } from '@/types/core'
import { useQueryClient } from '@tanstack/vue-query'
import { useMediaQuery } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { useSavePlaylistOrderQuery } from '@/composables/queries'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { useMainStore } from '@/store/main'

export function usePlaylistSorting(
  playlist: Ref<PlaylistDetail | undefined>,
  playlistId: Ref<string>,
  canEdit: Ref<boolean>,
  commentPostId: Ref<string | null>,
  onStart: () => void,
) {
  const store = useMainStore()
  const auth = useAuthStore()
  const queryClient = useQueryClient()
  const savingOrder = ref(false)
  const localSongs = ref<PlaylistSongItem[]>([])
  const isMobile = useMediaQuery('(max-width: 767px)')
  const hasCoarsePointer = useMediaQuery('(any-pointer: coarse)')
  const needsSortingMode = computed(() => isMobile.value || hasCoarsePointer.value)
  const sorting = ref(false)
  const sortDragging = ref(false)
  const draftSongs = ref<PlaylistSongItem[]>([])
  const originalOrder = ref<number[]>([])
  const { mutateAsync: savePlaylistOrder } = useSavePlaylistOrderQuery()
  const orderChanged = computed(() => sorting.value
    && (draftSongs.value.length !== originalOrder.value.length
      || draftSongs.value.some((song, index) => song.songId !== originalOrder.value[index])),
  )
  const displayedSongs = computed({
    get: () => sorting.value ? draftSongs.value : localSongs.value,
    set: (songs: PlaylistSongItem[]) => {
      if (sorting.value)
        draftSongs.value = songs
      else
        localSongs.value = songs
    },
  })
  const showUnsavedOrderDialog = ref(false)
  let resolveNavigation: ((leave: boolean) => void) | null = null

  function startSorting() {
    if (!canEdit.value || savingOrder.value || localSongs.value.length < 2)
      return
    onStart()
    draftSongs.value = [...localSongs.value]
    originalOrder.value = localSongs.value.map(song => song.songId)
    sorting.value = true
  }

  function cancelSorting() {
    if (savingOrder.value)
      return
    sorting.value = false
    draftSongs.value = []
    originalOrder.value = []
    sortDragging.value = false
  }

  function finishNavigation(leave: boolean) {
    const resolve = resolveNavigation
    resolveNavigation = null
    showUnsavedOrderDialog.value = false
    resolve?.(leave)
  }

  async function persistSongs(songs: PlaylistSongItem[]) {
    if (!canEdit.value || !playlist.value || savingOrder.value)
      return false
    const id = playlist.value.id
    const revision = store.favoritesRevision
    const userId = auth.user?.id
    savingOrder.value = true
    try {
      await savePlaylistOrder({ id, songIds: songs.map(song => song.songId) })
      if (revision !== store.favoritesRevision || id !== playlistId.value || auth.user?.id !== userId)
        return false
      // 同步详情缓存，避免退出排序模式时被旧顺序覆盖。
      queryClient.setQueryData<PlaylistDetail>(['playlistDetail', id, userId ?? null], current => current && { ...current, songs })
      localSongs.value = songs
      void queryClient.invalidateQueries({ queryKey: ['playlistDetail', id] })
      return true
    }
    finally {
      savingOrder.value = false
    }
  }

  async function saveSorting() {
    if (sortDragging.value || !orderChanged.value)
      return false
    try {
      if (!await persistSongs([...draftSongs.value]))
        return false
      cancelSorting()
      toast.success(t('Playlist.song_order_saved'))
      return true
    }
    catch (error) {
      toast.error(t('Playlist.failed_to_save_order', { p0: error instanceof Error ? error.message : t('App.unknown_error') }))
      return false
    }
  }

  async function onDragEnd() {
    sortDragging.value = false
    if (sorting.value)
      return
    try {
      await persistSongs([...localSongs.value])
    }
    catch (error) {
      toast.error(t('Playlist.failed_to_save_order', { p0: error instanceof Error ? error.message : t('App.unknown_error') }))
      void queryClient.invalidateQueries({ queryKey: ['playlistDetail', playlistId.value] })
    }
  }

  function confirmNavigation() {
    if (savingOrder.value || sortDragging.value)
      return false
    if (!orderChanged.value) {
      cancelSorting()
      return true
    }
    resolveNavigation?.(false)
    showUnsavedOrderDialog.value = true
    return new Promise<boolean>((resolve) => {
      resolveNavigation = resolve
    })
  }

  async function saveAndLeave() {
    if (await saveSorting())
      finishNavigation(true)
  }

  function discardAndLeave() {
    cancelSorting()
    finishNavigation(true)
  }

  onBeforeRouteLeave(confirmNavigation)
  onBeforeRouteUpdate((to, from) => {
    if (to.params.id !== from.params.id || (sorting.value && to.query.commentPostId === commentPostId.value))
      return confirmNavigation()
  })
  watch(showUnsavedOrderDialog, (visible) => {
    if (!visible)
      finishNavigation(false)
  })
  watch(canEdit, (editable) => {
    if (!editable) {
      cancelSorting()
      finishNavigation(false)
    }
  })
  function onBeforeUnload(event: BeforeUnloadEvent) {
    if (orderChanged.value || savingOrder.value) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
  onUnmounted(() => {
    window.removeEventListener('beforeunload', onBeforeUnload)
    finishNavigation(false)
  })

  watch(playlist, (val) => {
    if (val) {
      localSongs.value = val.type === 'favorites'
        ? val.songs.map(song => ({ ...song, playbackSource: 'favorites' as const }))
        : [...val.songs]
    }
  }, { immediate: true })

  return {
    localSongs,
    displayedSongs,
    savingOrder,
    needsSortingMode,
    sorting,
    sortDragging,
    orderChanged,
    startSorting,
    cancelSorting,
    saveSorting,
    onDragEnd,
    persistSongs,
    showUnsavedOrderDialog,
    finishNavigation,
    saveAndLeave,
    discardAndLeave,
  }
}
