<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { toast } from 'vue-sonner'
import draggable from 'vuedraggable'
import { useDragAutoScroll } from '@/composables/useDragAutoScroll'
import { usePlayerSheetDrag } from '@/composables/usePlayerSheetDrag'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { usePlayerStore } from '@/store/player'
import { getCoverUrl } from '@/utils/resources'
import { getShuffleQueueIds } from '@/utils/shuffle'
import { formatDuration } from '@/utils/time'

const player = usePlayerStore()
const auth = useAuthStore()
const { playlist, currentIndex, showPlaylist, playMode, shuffleState } = storeToRefs(player)
const isShuffle = computed(() => playMode.value === 'shuffle')
const displayedPlaylist = computed(() => {
  const entries = playlist.value.map((song, index) => ({ song, index, key: `${song.songId}:${index}` }))
  if (!isShuffle.value)
    return entries
  const byId = new Map(entries.map(entry => [entry.song.songId, entry]))
  const current = entries[currentIndex.value]
  if (current)
    byId.set(current.song.songId, current)
  return getShuffleQueueIds(shuffleState.value, player.currentSong?.songId)
    .flatMap(id => byId.has(id) ? [byId.get(id)!] : [])
})

const showCreatePlaylistDialog = ref(false)
const showSelectPlaylistDialog = ref(false)
const isMobileViewport = useMediaQuery('(max-width: 767px)')
const queuePanel = useTemplateRef<HTMLElement>('queuePanel')
const { isDragging: isQueueDragging, start: startQueueScroll, stop: stopQueueScroll } = useDragAutoScroll(
  () => queuePanel.value?.querySelector<HTMLElement>('[data-overlayscrollbars-viewport]'),
  () => isMobileViewport.value ? 80 : 160,
)
const queueHeaderDrag = usePlayerSheetDrag(queuePanel, showPlaylist, computed(() => isMobileViewport.value && !isQueueDragging.value), () => {
  showPlaylist.value = false
})
watch([showPlaylist, isShuffle], ([visible, shuffled]) => {
  if (!visible || shuffled)
    stopQueueScroll()
})

const playlistSongIds = computed(() => displayedPlaylist.value.map(entry => entry.song.songId))

watch(showPlaylist, async (val) => {
  if (val && currentIndex.value >= 0) {
    await nextTick()
    document.querySelector(`[data-playlist-index="${currentIndex.value}"]`)?.scrollIntoView({ block: 'center' })
  }
})

function saveAsNew() {
  if (!auth.requireLogin())
    return
  showCreatePlaylistDialog.value = true
}

function overwriteExisting() {
  if (!auth.requireLogin())
    return
  showSelectPlaylistDialog.value = true
}

function onDragEnd(evt: { oldIndex: number, newIndex: number }) {
  stopQueueScroll()
  if (!isShuffle.value && evt.oldIndex !== evt.newIndex) {
    player.reorderPlaylist(evt.oldIndex, evt.newIndex)
  }
}

function playSong(index: number) {
  player.playSong(index)
}

function removeSong(index: number) {
  player.removeFromPlaylist(index)
}

function clearAll() {
  player.clearPlaylist()
  showPlaylist.value = false
  toast.success(t('PlayerPlaylist.queue_cleared'))
}
</script>

<template>
  <Transition name="player-panel">
    <div
      v-show="showPlaylist"
      class="player-sheet queue-sheet fixed inset-0 z-80 flex justify-end"
      @click.self="showPlaylist = false"
    >
      <div
        ref="queuePanel"
        class="queue-panel player-sheet-panel w-full max-w-md h-full flex flex-col shadow-2xl"
        @click.stop
      >
        <div
          class="player-sheet-header flex items-center justify-between px-4 py-3 border-b border-white/10"
          v-on="queueHeaderDrag"
        >
          <div class="text-white font-bold">
            {{ t('PlayerBar.queue') }}<span class="text-white/50 text-sm font-normal ml-2">{{ t('Random.song', { p0: displayedPlaylist.length }, Number(displayedPlaylist.length)) }}</span>
          </div>
          <div class="flex items-center gap-2">
            <Dropdown
              v-if="!isShuffle"
              position="down"
              :options="[
                { label: t('PlayerPlaylist.save_as_a_new_playlist'), onClick: saveAsNew },
                { label: t('PlayerPlaylist.replace_an_existing_playlist'), onClick: overwriteExisting },
              ]"
            >
              <AppButton variant="dark" size="sm">
                <LucideListPlus class="size-4" />{{ t('CommentItem.save') }}
              </AppButton>
            </Dropdown>
            <AppButton
              variant="dark" size="sm"
              @click="clearAll"
            >
              {{ t('AlbumPickerDialog.clear') }}
            </AppButton>
            <AppButton
              icon-only
              size="sm"
              variant="dark"
              :aria-label="t('PlayerPlaylist.close_queue')"
              @click="showPlaylist = false"
            >
              <LucideX class="size-5" />
            </AppButton>
          </div>
        </div>

        <p v-if="isShuffle" class="flex items-center gap-2 px-4 py-2 text-xs text-white/50 border-b border-white/10">
          <LucideShuffle class="size-3.5 shrink-0" />
          {{ t('PlayerPlaylist.shuffled_queue_hint') }}
        </p>

        <OverlayScrollbarsComponent class="flex-1" :options="{ scrollbars: { theme: 'os-theme-custom-light', autoHide: 'leave', clickScroll: true } }" defer>
          <draggable
            :model-value="displayedPlaylist"
            item-key="key"
            handle=".drag-handle"
            :disabled="isShuffle"
            :animation="200"
            :scroll="false"
            @start="startQueueScroll"
            @end="onDragEnd"
          >
            <template #item="{ element }">
              <div
                :data-playlist-index="element.index"
                class="flex items-center px-4 py-2 hover:bg-white/5 transition-colors group mr-1"
                :class="{ 'bg-white/10': element.index === currentIndex }"
              >
                <div v-if="!isShuffle" class="drag-handle cursor-grab active:cursor-grabbing touch-none select-none text-white/30 hover:text-white/60 mr-2 shrink-0">
                  <LucideGripVertical class="size-4" />
                </div>

                <LazyImg
                  class="size-10 rounded"
                  :src="getCoverUrl(element.song.albumPlatforms, '96px', element.song.albumCoverUrl)"
                />

                <div
                  class="flex-1 min-w-0 ml-3 cursor-pointer"
                  @click="playSong(element.index)"
                >
                  <div class="text-sm truncate" :class="element.index === currentIndex ? 'text-blue-400' : 'text-white'">
                    {{ element.song.songName }}
                  </div>
                  <div class="text-xs text-white/40 truncate">
                    {{ element.song.albumName }}
                  </div>
                </div>

                <div class="text-xs text-white/40 ml-2 shrink-0">
                  {{ formatDuration(element.song.duration) }}
                </div>

                <AppButton
                  icon-only
                  size="xs"
                  variant="dark"
                  class="text-white/30 hover:text-red-400 ml-2 md:opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                  :aria-label="t('PlayerPlaylist.remove_song')"
                  @click.stop="removeSong(element.index)"
                >
                  <LucideX class="size-4" />
                </AppButton>
              </div>
            </template>
          </draggable>

          <div v-if="playlist.length === 0" class="text-white/30 text-center mt-16">
            {{ t('PlayerPlaylist.the_queue_is_empty') }}
          </div>
        </OverlayScrollbarsComponent>
      </div>
    </div>
  </Transition>

  <CreatePlaylistDialog
    v-model="showCreatePlaylistDialog"
    :initial-song-ids="playlistSongIds"
  />

  <SelectPlaylistDialog
    v-model="showSelectPlaylistDialog"
    :song-ids="playlistSongIds"
    mode="overwrite"
  />
</template>

<style scoped>
@media (min-width: 768px) {
  .queue-sheet {
    --queue-gap: 12px;
    padding: var(--queue-gap) var(--queue-gap) calc(72px + var(--queue-gap));
  }

  .queue-panel {
    overflow: hidden;
  }
}

@media (max-width: 767px) {
  .queue-panel > * {
    /* 只有抽屉面板读取位移，避免每次下拉都重新计算歌曲行的样式。 */
    --sheet-drag-offset: 0px;
  }
}

.player-panel-enter-active,
.player-panel-leave-active {
  transition: all 0.3s ease;
}
.player-panel-enter-active > .queue-panel,
.player-panel-leave-active > .queue-panel {
  transition: transform 0.3s ease;
}

.player-panel-enter-from,
.player-panel-leave-to {
  background-color: transparent;
}
.player-panel-enter-from > .queue-panel,
.player-panel-leave-to > .queue-panel {
  transform: translateX(calc(100% + var(--queue-gap, 0px)));
}
</style>

<style scoped src="./player-panels.css"></style>
