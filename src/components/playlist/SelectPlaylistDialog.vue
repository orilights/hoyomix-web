<script setup lang="ts">
import type { PlaylistListItem } from '@/types/core'
import type { PlaylistSongPreview } from '@/types/player'
import { toast } from 'vue-sonner'
import { getPlaylistDetailApi, updatePlaylistSongsApi } from '@/api/music'
import { useMyPlaylistsQuery } from '@/composables/queries'
import { t } from '@/i18n'
import { useMainStore } from '@/store/main'
import { queryClient } from '@/utils/query-client'
import { getCoverUrl } from '@/utils/resources'

const props = defineProps<{
  songs: PlaylistSongPreview[]
  initialCoverAlbumId?: number | null
  mode?: 'add' | 'overwrite'
}>()

const emit = defineEmits<{
  success: []
}>()

const visible = defineModel<boolean>({ required: true })

const store = useMainStore()
const { albumList } = storeToRefs(store)

const { data: playlists, isPending: loading, isError, refetch } = useMyPlaylistsQuery(visible)
const submitting = ref(false)
const creating = ref(false)
const overwriteTarget = shallowRef<PlaylistListItem | null>(null)
const pendingSongs = shallowRef<PlaylistSongPreview[]>([])
const songIds = computed(() => pendingSongs.value.map(song => song.songId))

watch(visible, (open) => {
  if (!open) {
    creating.value = false
    overwriteTarget.value = null
    return
  }
  const seen = new Set<number>()
  pendingSongs.value = props.songs.filter(({ songId }) => {
    if (seen.has(songId))
      return false
    seen.add(songId)
    return true
  })
}, { immediate: true })

function finish() {
  visible.value = false
  emit('success')
}

function getCover(playlist: PlaylistListItem) {
  if (!playlist.coverAlbumId)
    return ''
  const album = albumList.value.find(a => a.id === playlist.coverAlbumId)
  return album ? getCoverUrl(album.platforms, '96px', album.coverUrl) : ''
}

function select(playlist: PlaylistListItem) {
  if (props.mode === 'overwrite') {
    overwriteTarget.value = playlist
    return
  }
  void submit(playlist)
}

async function submit(playlist: PlaylistListItem) {
  if (submitting.value)
    return
  submitting.value = true
  try {
    let finalIds: number[]
    if (props.mode === 'overwrite') {
      finalIds = songIds.value
    }
    else {
      const detail = await getPlaylistDetailApi(playlist.id)
      const existing = detail.songs.map(s => s.songId)
      finalIds = [...new Set([...existing, ...songIds.value])]
    }
    await updatePlaylistSongsApi(playlist.id, finalIds)
    toast.success(props.mode === 'overwrite' ? t('CreatePlaylistDialog.playlist_updated') : t('SelectPlaylistDialog.added_to_playlist'))
    void queryClient.invalidateQueries({ queryKey: ['myPlaylists'] })
    void queryClient.invalidateQueries({ queryKey: ['playlistDetail', playlist.id] })
    finish()
  }
  catch (error) {
    toast.error(t('SelectPlaylistDialog.action_failed', { p0: error instanceof Error ? error.message : t('App.unknown_error') }))
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppDialog v-model="visible">
    <template #title>
      {{ mode === 'overwrite' ? t('SelectPlaylistDialog.replace_playlist') : t('AlbumActions.add_to_playlist') }}
    </template>

    <button
      v-if="mode !== 'overwrite'"
      type="button"
      class="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100 border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors disabled:opacity-50"
      :disabled="submitting"
      @click="creating = true"
    >
      <span class="size-10 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
        <LucidePlus class="size-5" />
      </span>
      {{ t('DesktopSidebar.new_playlist') }}
      <LucideChevronRight class="size-4 text-gray-300 ml-auto" />
    </button>

    <div class="max-h-[min(20rem,calc(100dvh-14rem))] overflow-y-auto">
      <AsyncFade>
        <div v-if="loading" class="flex items-center justify-center gap-2 py-10 text-gray-400" role="status">
          <LucideLoader2 class="size-6 text-gray-400 animate-spin" />{{ t('App.loading') }}
        </div>
        <div v-else-if="isError" class="py-10 text-center text-sm text-gray-400" role="alert">
          {{ t('Music.failed_to_load_playlist') }}<AppButton size="sm" variant="ghost" @click="refetch()">
            {{ t('App.retry') }}
          </AppButton>
        </div>
        <div v-else-if="!playlists?.length" class="py-10 text-center text-sm text-gray-400">
          {{ t('DesktopSidebar.no_playlists') }}
        </div>
        <div v-else>
          <button
            v-for="pl in playlists"
            :key="pl.id"
            class="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 hover:dark:bg-gray-800 cursor-pointer transition-colors disabled:opacity-50"
            :disabled="submitting"
            @click="select(pl)"
          >
            <div class="size-10 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0">
              <LazyImg v-if="getCover(pl)" class="size-full rounded-lg" :src="getCover(pl)" />
              <div v-else class="size-full flex items-center justify-center">
                <LucideMusic class="size-5 text-gray-300" />
              </div>
            </div>
            <div class="text-left min-w-0">
              <p class="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                {{ pl.name }}
              </p>
              <p class="text-xs text-gray-400">
                {{ t('Random.song_alternate', { p0: pl.songCount }, Number(pl.songCount)) }}
              </p>
            </div>
            <LucideChevronRight class="size-4 text-gray-300 ml-auto shrink-0" />
          </button>
        </div>
      </AsyncFade>
    </div>

    <template v-if="mode !== 'overwrite'" #footer>
      <p class="px-5 py-3 text-xs text-gray-400 text-center">
        {{ t('SelectPlaylistDialog.add_song', { p0: songIds.length }, Number(songIds.length)) }}
      </p>
    </template>
  </AppDialog>

  <AppDialog
    :model-value="!!overwriteTarget"
    :title="t('SelectPlaylistDialog.replace_playlist')"
    @update:model-value="overwriteTarget = null"
  >
    <div class="px-6 py-5 text-sm">
      <p class="break-words text-gray-700 dark:text-gray-200">
        {{ t('SelectPlaylistDialog.overwrite_target', { name: overwriteTarget?.name }) }}
      </p>
      <p class="mt-2 text-red-500">
        {{ t('SelectPlaylistDialog.overwrite_warning') }}
      </p>
    </div>
    <template #footer>
      <div class="px-6 py-3 flex justify-end gap-2">
        <AppButton variant="outline" :disabled="submitting" @click="overwriteTarget = null">
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton>
        <AppButton variant="danger" :disabled="submitting" @click="overwriteTarget && submit(overwriteTarget)">
          <LucideLoader2 v-if="submitting" class="size-4 animate-spin" />
          {{ submitting ? t('Playlist.saving') : t('SelectPlaylistDialog.confirm_overwrite') }}
        </AppButton>
      </div>
    </template>
  </AppDialog>

  <CreatePlaylistDialog
    v-model="creating"
    :initial-songs="pendingSongs"
    :initial-cover-album-id="initialCoverAlbumId"
    @success="finish"
  />
</template>
