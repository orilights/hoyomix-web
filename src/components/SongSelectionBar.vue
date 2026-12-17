<script setup lang="ts">
import type { PlaylistSongItem } from '@/types/core'
import { toast } from 'vue-sonner'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { usePlayerStore } from '@/store/player'

const props = defineProps<{
  songs: PlaylistSongItem[]
  initialCoverAlbumId?: number
  canRemove?: boolean
  busy?: boolean
}>()

defineEmits<{ remove: [] }>()
const selectedIds = defineModel<Set<number>>('selectedIds', { required: true })
const selectedSongs = computed(() => props.songs.filter(song => selectedIds.value.has(song.songId)))
const auth = useAuthStore()
const player = usePlayerStore()
const picking = ref(false)

function clear() {
  selectedIds.value = new Set()
}

function play() {
  player.replacePlaylist(selectedSongs.value)
  toast.success(t('AlbumList.queue_replaced'))
  clear()
}

function addToQueue() {
  let count = 0
  for (const song of selectedSongs.value) {
    if (player.addToPlaylist(song).isNew)
      count++
  }
  toast.success(count ? t('Playlist.added_song_to_queue', { p0: count }, count) : t('Playlist.all_songs_are_already_in_the_queue'))
  clear()
}

function addToPlaylist() {
  if (auth.requireLogin())
    picking.value = true
}
</script>

<template>
  <div v-if="selectedSongs.length" aria-hidden="true" class="h-32 sm:h-14" />
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="selectedSongs.length"
        class="selection-bar fixed bottom-20 left-1/2 -translate-x-1/2 z-40 bg-gray-900 text-white rounded-2xl shadow-2xl p-2 flex items-center justify-center flex-wrap w-max max-w-[calc(100vw-1rem)] whitespace-nowrap"
      >
        <div class="flex items-center justify-between w-full sm:w-auto">
          <span class="text-sm text-white/70 px-2">{{ t('Playlist.song_selected', { p0: selectedSongs.length }, selectedSongs.length) }}</span>
          <AppButton variant="dark" icon-only :aria-label="t('AlbumPickerDialog.clear')" @click="clear">
            <LucideX class="size-4" />
          </AppButton>
        </div>
        <AppButton variant="dark" @click="play">
          <LucidePlay class="size-4" />{{ t('MusicActions.play') }}
        </AppButton>
        <AppButton variant="dark" @click="addToQueue">
          <LucidePlus class="size-4" />{{ t('SongList.add_to_queue') }}
        </AppButton>
        <AppButton variant="dark" @click="addToPlaylist">
          <LucideListMusic class="size-4" />{{ t('AlbumActions.add_to_playlist') }}
        </AppButton>
        <AppButton v-if="canRemove" variant="dark" class="hover:text-red-400" :disabled="busy" @click="$emit('remove')">
          <LucideTrash2 class="size-4" />{{ t('SongVideoEditDialog.delete') }}
        </AppButton>
      </div>
    </Transition>
  </Teleport>
  <SelectPlaylistDialog
    v-model="picking"
    :songs="selectedSongs"
    :initial-cover-album-id="initialCoverAlbumId"
    @success="clear"
  />
</template>

<style scoped>
@media (max-width: 639px) {
  .selection-bar {
    width: calc(100vw - 1rem);
  }

  .selection-bar > button {
    flex: 1;
    flex-direction: column;
    height: auto;
    padding: 0.375rem 0.25rem;
    font-size: 0.75rem;
    white-space: normal;
  }
}
</style>
