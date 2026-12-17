<script setup lang="ts">
import type { AlbumListItemInfo, PlaylistListItem } from '@/types/core'
import type { PlaylistSongPreview } from '@/types/player'
import { autoUpdate, flip, offset, shift, size, useFloating } from '@floating-ui/vue'
import { toast } from 'vue-sonner'
import { createPlaylistApi, updatePlaylistApi, updatePlaylistSongsApi } from '@/api/music'
import { t } from '@/i18n'
import { useMainStore } from '@/store/main'
import { queryClient } from '@/utils/query-client'
import { getCoverUrl } from '@/utils/resources'

const props = defineProps<{
  initialSongs?: PlaylistSongPreview[]
  mode?: 'create' | 'edit'
  existingPlaylist?: PlaylistListItem
  initialCoverAlbumId?: number | null
}>()

const emit = defineEmits<{
  success: [id: string]
}>()

const visible = defineModel<boolean>({ required: true })

const store = useMainStore()
const { albumList } = storeToRefs(store)

const loading = ref(false)
const expanded = ref(false)
const songs = computed(() => props.mode === 'edit' ? [] : props.initialSongs ?? [])
const name = ref('')
const description = ref('')
const isPublic = ref(false)
const coverAlbumId = ref<number | null>(null)
const albumSearchText = ref('')

const isEdit = computed(() => props.mode === 'edit')

watch(visible, (v) => {
  if (!v)
    return
  expanded.value = false
  if (isEdit.value && props.existingPlaylist) {
    name.value = props.existingPlaylist.name
    description.value = props.existingPlaylist.description ?? ''
    isPublic.value = props.existingPlaylist.isPublic
    coverAlbumId.value = props.existingPlaylist.coverAlbumId
    albumSearchText.value = albumList.value.find(a => a.id === props.existingPlaylist!.coverAlbumId)?.name ?? ''
  }
  else {
    name.value = ''
    description.value = ''
    isPublic.value = false
    coverAlbumId.value = props.initialCoverAlbumId ?? null
    albumSearchText.value = albumList.value.find(a => a.id === props.initialCoverAlbumId)?.name ?? ''
  }
}, { immediate: false })

const filteredAlbums = computed<AlbumListItemInfo[]>(() => {
  const q = albumSearchText.value.trim().toLowerCase()
  if (!q)
    return albumList.value.slice(0, 20)
  return albumList.value.filter(a => a.name.toLowerCase().includes(q)).slice(0, 20)
})

const showAlbumDropdown = ref(false)
const albumInput = useTemplateRef<HTMLInputElement>('albumInput')
const albumMenu = useTemplateRef<HTMLElement>('albumMenu')
const albumMenuOpen = computed(() => visible.value && showAlbumDropdown.value && filteredAlbums.value.length > 0)
const { floatingStyles: albumMenuStyles } = useFloating(albumInput, albumMenu, {
  placement: 'bottom-start',
  strategy: 'fixed',
  open: albumMenuOpen,
  whileElementsMounted: autoUpdate,
  middleware: [
    offset(4),
    flip({ padding: 8 }),
    shift({ padding: 8 }),
    size({
      padding: 8,
      apply({ availableWidth, availableHeight, rects, elements }) {
        Object.assign(elements.floating.style, {
          width: `${Math.min(rects.reference.width, Math.max(0, availableWidth))}px`,
          maxHeight: `${Math.max(0, Math.min(192, availableHeight))}px`,
        })
      },
    }),
  ],
})

watch(visible, () => {
  showAlbumDropdown.value = false
})

function selectAlbum(album: AlbumListItemInfo) {
  coverAlbumId.value = album.id
  albumSearchText.value = album.name
  showAlbumDropdown.value = false
}

function clearAlbum() {
  coverAlbumId.value = null
  albumSearchText.value = ''
}

function onAlbumInput() {
  showAlbumDropdown.value = true
  const match = albumList.value.find(a => a.name === albumSearchText.value)
  if (!match)
    coverAlbumId.value = null
}

const coverAlbumInfo = computed(() =>
  coverAlbumId.value ? albumList.value.find(a => a.id === coverAlbumId.value) : null,
)

const coverPreviewUrl = computed(() =>
  coverAlbumInfo.value ? getCoverUrl(coverAlbumInfo.value.platforms, '96px', coverAlbumInfo.value.coverUrl) : '',
)

const hasPendingReview = computed(() =>
  props.existingPlaylist?.reviewStatus === 'pending',
)

const isFavoritesPlaylist = computed(() =>
  isEdit.value && props.existingPlaylist?.type === 'favorites',
)

const willTriggerMakePublicReview = computed(() => {
  if (!isPublic.value)
    return false
  if (!isEdit.value)
    return true
  return props.existingPlaylist?.isPublic === false
})

const willTriggerUpdateInfoReview = computed(() => {
  if (!isEdit.value || !props.existingPlaylist?.isPublic || willTriggerMakePublicReview.value)
    return false
  return (
    name.value.trim() !== props.existingPlaylist.name
    || (description.value.trim() || '') !== (props.existingPlaylist.description ?? '')
  )
})

function invalidatePlaylists() {
  for (const key of ['myPlaylists', 'favoritePlaylists', 'playlists', 'playlistCollection'])
    void queryClient.invalidateQueries({ queryKey: [key] })
}

async function submit() {
  if (!name.value.trim()) {
    toast.error(t('CreatePlaylistDialog.enter_a_playlist_name'))
    return
  }
  const songIds = songs.value.map(song => song.songId)
  if (songIds.length > 999) {
    toast.error(t('CreatePlaylistDialog.too_many_songs'))
    return
  }
  loading.value = true
  try {
    let playlistId: string
    if (isEdit.value && props.existingPlaylist) {
      const data: any = { coverAlbumId: coverAlbumId.value }
      if (!isFavoritesPlaylist.value) {
        data.name = name.value.trim()
        data.description = description.value.trim()
        data.isPublic = isPublic.value
      }
      const res = await updatePlaylistApi(props.existingPlaylist.id, data)
      playlistId = res.id
    }
    else {
      const res = await createPlaylistApi({
        name: name.value.trim(),
        description: description.value.trim(),
        coverAlbumId: coverAlbumId.value,
        isPublic: isPublic.value,
      })
      playlistId = res.id
      if (songIds.length) {
        try {
          await updatePlaylistSongsApi(playlistId, songIds)
        }
        catch (error) {
          // Return to the picker so retrying targets the playlist already created.
          visible.value = false
          invalidatePlaylists()
          toast.error(t('CreatePlaylistDialog.songs_failed', { reason: error instanceof Error ? error.message : t('App.unknown_error') }))
          return
        }
      }
    }
    if (willTriggerMakePublicReview.value)
      toast.info(t('CreatePlaylistDialog.public_access_requested_the_playlist_will_become_public_after'))
    else if (willTriggerUpdateInfoReview.value)
      toast.info(t('CreatePlaylistDialog.changes_submitted_for_review_and_will_take_effect_after'))
    else
      toast.success(isEdit.value ? t('CreatePlaylistDialog.playlist_updated') : t('CreatePlaylistDialog.playlist_created'))
    invalidatePlaylists()
    visible.value = false
    emit('success', playlistId)
  }
  catch (error) {
    toast.error(isEdit.value ? t('CreatePlaylistDialog.update_failed', { p0: error instanceof Error ? error.message : t('App.unknown_error') }) : t('CreatePlaylistDialog.creation_failed', { p0: error instanceof Error ? error.message : t('App.unknown_error') }))
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <AppDialog v-model="visible" :close-on-click-overlay="false" size="md">
    <template #title>
      {{ isEdit ? t('CreatePlaylistDialog.edit_playlist') : t('DesktopSidebar.new_playlist') }}
    </template>

    <div class="p-6 space-y-4 max-h-[calc(100dvh-11rem)] overflow-y-auto overscroll-contain">
      <div v-if="songs.length" class="rounded-lg bg-gray-50 dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-200">
        <component
          :is="songs.length > 1 ? 'button' : 'div'"
          :type="songs.length > 1 ? 'button' : undefined"
          :aria-expanded="songs.length > 1 ? expanded : undefined"
          class="w-full flex items-center gap-2 px-3 py-2.5 text-left rounded-lg"
          :class="{ 'cursor-pointer hover:bg-black/5 dark:hover:bg-white/5': songs.length > 1 }"
          @click="songs.length > 1 && (expanded = !expanded)"
        >
          <LucideMusic class="size-4 shrink-0 text-gray-400" />
          <span class="truncate">{{ songs[0].songName }}</span>
          <template v-if="songs.length > 1">
            <span class="shrink-0">{{ t('CreatePlaylistDialog.song_count', { total: songs.length, others: songs.length - 1 }, songs.length - 1) }}</span>
            <LucideChevronDown class="size-4 shrink-0 ml-auto transition-transform" :class="{ 'rotate-180': expanded }" />
          </template>
        </component>
        <ol v-if="expanded" class="max-h-48 overflow-y-auto overscroll-contain border-t border-gray-200 dark:border-gray-700 py-1">
          <li v-for="(song, index) in songs" :key="song.songId" class="flex gap-3 px-3 py-1.5">
            <span class="w-6 shrink-0 text-right tabular-nums text-gray-400">{{ index + 1 }}</span>
            <span class="break-words min-w-0">{{ song.songName }}</span>
          </li>
        </ol>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{{ t('CreatePlaylistDialog.playlist_name') }}<span class="text-red-500">*</span></label>
        <input
          v-model="name"
          type="text"
          :placeholder="t('CreatePlaylistDialog.enter_playlist_name')"
          maxlength="30"
          class="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-100 disabled:dark:bg-gray-800 disabled:cursor-not-allowed"
          :disabled="isFavoritesPlaylist"
        >
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{{ t('CreatePlaylistDialog.description_optional') }}</label>
        <textarea
          v-model="description"
          :placeholder="t('CreatePlaylistDialog.enter_a_playlist_description')"
          maxlength="500"
          rows="2"
          class="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none disabled:bg-gray-100 disabled:dark:bg-gray-800 disabled:cursor-not-allowed"
          :disabled="isFavoritesPlaylist"
        />
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{{ t('CreatePlaylistDialog.cover_album_optional') }}</label>
        <div class="flex items-center gap-2">
          <LazyImg v-if="coverPreviewUrl" class="size-10 rounded-lg" :src="coverPreviewUrl" />
          <div v-else class="size-10 rounded-lg bg-gray-100 dark:bg-gray-800 shrink-0 flex items-center justify-center">
            <LucideImage class="size-5 text-gray-300" />
          </div>
          <div class="relative flex-1">
            <input
              ref="albumInput"
              v-model="albumSearchText"
              type="text"
              :placeholder="t('CreatePlaylistDialog.search_albums')"
              class="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              @input="onAlbumInput"
              @focus="showAlbumDropdown = true"
              @blur="showAlbumDropdown = false"
            >
            <Teleport to="body">
              <div
                v-if="albumMenuOpen"
                ref="albumMenu"
                :style="albumMenuStyles"
                class="bg-white dark:bg-[var(--theme-surface)] border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-[1001] overflow-y-auto overscroll-contain"
                @mousedown.prevent
              >
                <button
                  v-for="album in filteredAlbums"
                  :key="album.id"
                  class="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 hover:dark:bg-gray-800 cursor-pointer"
                  @click="selectAlbum(album)"
                >
                  {{ album.name }}
                </button>
              </div>
            </Teleport>
          </div>
          <button
            v-if="coverAlbumId"
            class="text-gray-400 hover:text-red-500 cursor-pointer"
            @click="clearAlbum"
          >
            <LucideX class="size-4" />
          </button>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <label class="text-sm font-medium text-gray-700 dark:text-gray-300">{{ t('CreatePlaylistDialog.public_playlist') }}</label>
        <Tooltip :content="hasPendingReview ? t('CreatePlaylistDialog.a_review_is_pending_please_wait_for_it_to') : (isFavoritesPlaylist ? t('CreatePlaylistDialog.visibility_cannot_be_changed_for_a_saved_playlist') : '')" placement="top">
          <button
            class="relative w-10 h-5.5 rounded-full transition-colors"
            :class="[
              isPublic ? 'bg-blue-500' : 'bg-gray-200 dark:bg-gray-700',
              (hasPendingReview || isFavoritesPlaylist) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
            ]"
            :disabled="hasPendingReview || isFavoritesPlaylist"
            @click="!hasPendingReview && !isFavoritesPlaylist && (isPublic = !isPublic)"
          >
            <span
              class="absolute top-0.5 left-0.5 size-4.5 bg-white rounded-full shadow transition-transform"
              :class="isPublic ? 'translate-x-4.5' : ''"
            />
          </button>
        </Tooltip>
        <span class="text-xs text-gray-400">{{ isPublic ? t('CreatePlaylistDialog.visible_to_everyone') : t('Playlist.only_me') }}</span>
      </div>

      <div
        v-if="isFavoritesPlaylist"
        class="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-yellow-50 dark:bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 text-sm"
      >
        <LucideInfo class="size-4 mt-0.5 shrink-0" />
        <span>{{ t('CreatePlaylistDialog.only_the_cover_can_be_changed_for_a_saved') }}</span>
      </div>

      <div
        v-if="willTriggerMakePublicReview"
        class="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 text-sm"
      >
        <LucideInfo class="size-4 mt-0.5 shrink-0" />
        <span>{{ t('CreatePlaylistDialog.public_access_requires_approval_the_playlist_stays_private_until') }}</span>
      </div>

      <div
        v-else-if="willTriggerUpdateInfoReview"
        class="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 text-sm"
      >
        <LucideInfo class="size-4 mt-0.5 shrink-0" />
        <span>{{ t('CreatePlaylistDialog.changes_to_the_name_or_description_of_a_public') }}</span>
      </div>
    </div>

    <template #footer>
      <div class="px-6 py-4 flex justify-end gap-3">
        <AppButton
          variant="ghost"
          @click="visible = false"
        >
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton>
        <AppButton
          variant="primary"
          :disabled="loading || !name.trim()"
          @click="submit"
        >
          {{ loading ? t('Playlist.saving') : (isEdit ? t('CreatePlaylistDialog.save_changes') : t('CreatePlaylistDialog.create_playlist')) }}
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>
