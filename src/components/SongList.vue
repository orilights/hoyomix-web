<script setup lang="ts">
import type { PlaylistSongItem } from '@/types/core'
import type { SongListGroup } from '@/types/song-list'
import { useMediaQuery } from '@vueuse/core'
import draggable from 'vuedraggable'
import SongListPlaybackDialog from '@/components/SongListPlaybackDialog.vue'
import SongQueueAddDialog from '@/components/SongQueueAddDialog.vue'
import { useDragAutoScroll } from '@/composables/useDragAutoScroll'
import { t } from '@/i18n'
import { useMainStore } from '@/store/main'
import { usePlayerStore } from '@/store/player'
import { getCoverUrl } from '@/utils/resources'
import { formatDuration } from '@/utils/time'

type DisplayRow
  = | { type: 'group', key: string, label: string }
    | { type: 'song', key: string, song: PlaylistSongItem, displayIndex: number, absoluteIndex: number }

const props = withDefaults(defineProps<{
  songs?: PlaylistSongItem[]
  groups?: SongListGroup[]
  showCover?: boolean
  showAlbum?: boolean
  ranked?: boolean
  emptyText?: string
  playlistId?: string
  selectable?: boolean
  selectedIds?: Set<number>
  reorderable?: boolean
  sorting?: boolean
  busy?: boolean
  loadPlaybackSongs?: () => Promise<PlaylistSongItem[]>
}>(), {
  songs: () => [],
  groups: () => [],
  selectedIds: () => new Set<number>(),
})

const emit = defineEmits<{
  'update:songs': [songs: PlaylistSongItem[]]
  'update:selectedIds': [ids: Set<number>]
  'reorderStart': []
  'reorderEnd': []
}>()

const slots = defineSlots<{
  'row-actions': (props: { song: PlaylistSongItem }) => any
  'empty': () => any
  'song-description': (props: { song: PlaylistSongItem }) => any
}>()
const router = useRouter()
const store = useMainStore()
const player = usePlayerStore()
const listRoot = useTemplateRef<HTMLElement>('listRoot')
const { isDragging, start: startSortScroll, stop: stopSortScroll } = useDragAutoScroll(
  () => listRoot.value?.closest<HTMLElement>('[data-overlayscrollbars-viewport]'),
  () => props.sorting ? 80 : 160,
)
const showSmColumns = useMediaQuery('(min-width: 640px)')
const showMdColumns = useMediaQuery('(min-width: 768px)')
const playbackDialog = useTemplateRef<InstanceType<typeof SongListPlaybackDialog>>('playbackDialog')
const queueAddDialog = useTemplateRef<InstanceType<typeof SongQueueAddDialog>>('queueAddDialog')

const displayRows = computed<DisplayRow[]>({
  get: () => {
    if (props.groups.length) {
      let absoluteIndex = 0
      return props.groups.flatMap(group => [
        { type: 'group' as const, key: `group-${group.key}`, label: group.label },
        ...group.songs.map((song, index) => ({
          type: 'song' as const,
          key: `song-${group.key}-${song.songId}`,
          song,
          displayIndex: index + 1,
          absoluteIndex: absoluteIndex++,
        })),
      ])
    }

    return props.songs.map((song, index) => ({
      type: 'song' as const,
      key: `song-${song.songId}`,
      song,
      displayIndex: index + 1,
      absoluteIndex: index,
    }))
  },
  set: rows => emit('update:songs', rows.flatMap(row => row.type === 'song' ? [row.song] : [])),
})

const songCount = computed(() => props.groups.length
  ? props.groups.reduce((count, group) => count + group.songs.length, 0)
  : props.songs.length,
)

const allSelected = computed(() =>
  songCount.value > 0
  && displayRows.value.every(row => row.type === 'group' || props.selectedIds.has(row.song.songId)),
)

const columnCount = computed(() =>
  3 + Number(props.selectable)
  + Number(!props.sorting && showMdColumns.value)
  + Number(props.showCover && showSmColumns.value)
  + Number(props.showAlbum && showMdColumns.value),
)

const hasExtraActions = computed(() => props.reorderable || Boolean(slots['row-actions']))

function toggleSelect(songId: number) {
  const next = new Set(props.selectedIds)
  if (next.has(songId))
    next.delete(songId)
  else
    next.add(songId)
  emit('update:selectedIds', next)
}

function toggleSelectAll() {
  if (allSelected.value) {
    emit('update:selectedIds', new Set())
    return
  }

  emit('update:selectedIds', new Set(
    displayRows.value.flatMap(row => row.type === 'song' ? [row.song.songId] : []),
  ))
}

function handleRowClick(song: PlaylistSongItem) {
  if (props.sorting || isDragging.value)
    return
  if (props.selectable) {
    toggleSelect(song.songId)
    return
  }
  if (props.playlistId) {
    router.push({
      name: 'PlaylistMusicInfo',
      params: { playlistId: props.playlistId, musicId: song.songId },
    })
    return
  }

  router.push({
    name: 'MusicInfo',
    params: { albumId: song.albumId, musicId: song.songId },
  })
}

function playSong(song: PlaylistSongItem) {
  const songs = displayRows.value.flatMap(row => row.type === 'song' ? [row.song] : [])
  playbackDialog.value?.play({
    songId: song.songId,
    loadSong: async () => song,
    loadSongs: props.loadPlaybackSongs ?? (async () => songs),
  })
}

function handleDragStart(event: { originalEvent?: MouseEvent | TouchEvent }) {
  startSortScroll(event)
  emit('reorderStart')
}

function handleDragEnd() {
  stopSortScroll()
  emit('reorderEnd')
}
</script>

<template>
  <div
    ref="listRoot"
    class="bg-black/5 dark:bg-white/5 rounded-xl pt-2 pb-4 overflow-hidden"
  >
    <table v-if="songCount" class="w-full table-fixed">
      <thead>
        <tr class="text-left">
          <th v-if="selectable" class="pl-3 p-2 w-[40px]">
            <input
              type="checkbox"
              class="song-checkbox"
              :checked="allSelected"
              :indeterminate="selectedIds.size > 0 && !allSelected"
              :aria-label="t('SongList.select_all_songs')"
              @change="toggleSelectAll"
            >
          </th>
          <th class="p-2 text-center" :class="ranked ? 'w-[56px]' : 'w-[48px]'">
            #
          </th>
          <th v-if="showCover" class="hidden sm:table-cell p-2 w-[56px]" />
          <th class="p-2">
            {{ t('SongList.song') }}
          </th>
          <th v-if="showAlbum" class="hidden md:table-cell p-2 w-[200px]">
            {{ t('SongList.album') }}
          </th>
          <th v-if="!sorting" class="p-2 w-[100px]">
            {{ t('SongList.duration') }}
          </th>
          <th v-if="sorting" class="p-2 w-[56px]">
            <span class="sr-only">{{ t('SongList.drag_to_reorder') }}</span>
          </th>
          <th
            v-else
            class="hidden md:table-cell p-2"
            :class="hasExtraActions ? 'w-[160px]' : 'w-[120px]'"
          />
        </tr>
      </thead>
      <draggable
        v-model="displayRows"
        tag="tbody"
        item-key="key"
        handle=".song-list-drag-handle"
        :disabled="!reorderable || busy"
        :animation="200"
        :force-fallback="sorting"
        :fallback-on-body="sorting"
        :scroll="false"
        @start="handleDragStart"
        @end="handleDragEnd"
      >
        <template #item="{ element: row }">
          <tr v-if="row.type === 'group'">
            <td :colspan="columnCount">
              <div class="text-gray-600 dark:text-gray-400 py-2 px-3 text-sm">
                {{ row.label }}
              </div>
            </td>
          </tr>
          <tr
            v-else
            :data-song-id="row.song.songId"
            class="cursor-pointer transition-colors group"
            :class="{
              'bg-blue-50/60 dark:bg-blue-500/15': selectedIds.has(row.song.songId),
              'hover:bg-black/8 hover:dark:bg-white/8': !isDragging,
            }"
            @click="handleRowClick(row.song)"
          >
            <td v-if="selectable" class="pl-3 p-2">
              <input
                type="checkbox"
                class="song-checkbox"
                :checked="selectedIds.has(row.song.songId)"
                :aria-label="t('SongList.select_song', { p0: row.song.songName })"
                @click.stop
                @change="toggleSelect(row.song.songId)"
              >
            </td>
            <td class="p-2 text-center text-gray-500 dark:text-gray-400 text-sm">
              <span
                v-if="player.isPlaying && player.currentSong?.songId === row.song.songId"
                class="song-list-playing inline-flex h-6 w-6 items-center justify-center gap-[2px] align-middle text-blue-500"
                role="img"
                :aria-label="t('SongList.now_playing', { p0: row.song.songName })"
              >
                <span v-for="bar in 3" :key="bar" class="song-list-playing-bar" aria-hidden="true" />
              </span>
              <span
                v-else-if="ranked"
                class="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold"
                :class="row.absoluteIndex < 3
                  ? ['text-white', row.absoluteIndex === 0 ? 'bg-amber-400' : row.absoluteIndex === 1 ? 'bg-gray-400' : 'bg-orange-400']
                  : ''"
              >
                {{ row.displayIndex }}
              </span>
              <template v-else>
                {{ row.displayIndex }}
              </template>
            </td>
            <td v-if="showCover" class="hidden sm:table-cell align-middle p-2">
              <div class="size-10 overflow-hidden rounded-md">
                <CoverImage :src="getCoverUrl(row.song.albumPlatforms, '96px', row.song.albumCoverUrl)" />
              </div>
            </td>
            <td class="p-2 min-w-0">
              <p class="truncate text-sm font-medium" :title="row.song.songName">
                {{ row.song.songName }}
              </p>
              <p v-if="row.song.songDescription" class="truncate text-xs text-gray-500 dark:text-gray-400">
                {{ row.song.songDescription }}
              </p>
              <slot name="song-description" :song="row.song">
                <div v-if="row.song.maps?.length" class="mt-1 space-y-1 text-xs text-gray-500 dark:text-gray-400">
                  <div v-for="map in row.song.maps" :key="map.id" class="flex items-start gap-1">
                    <LucideMapPin class="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                    <span class="min-w-0 break-words">{{ map.path.join(' / ') }}<span v-if="map.note"> · {{ map.note }}</span></span>
                  </div>
                </div>
              </slot>
            </td>
            <td v-if="showAlbum" class="hidden md:table-cell p-2 text-sm text-gray-500 dark:text-gray-400 truncate" :title="row.song.albumName">
              <RouterLink
                :to="{ name: 'AlbumInfo', params: { id: row.song.albumId } }"
                class="hover:text-blue-500 transition-colors"
                @click.stop
              >
                {{ row.song.albumName }}
              </RouterLink>
            </td>
            <td v-if="!sorting" class="p-2 text-sm text-gray-500 dark:text-gray-400">
              {{ formatDuration(row.song.duration) }}
            </td>
            <td v-if="sorting" class="p-2" @click.stop>
              <button
                type="button"
                class="song-list-drag-handle size-10 flex items-center justify-center rounded-lg text-gray-400 cursor-grab active:cursor-grabbing touch-none select-none hover:bg-gray-500/10"
                :class="{ 'pointer-events-none opacity-40': busy }"
                :disabled="busy"
                :aria-label="t('SongList.drag_to_reorder_alternate', { p0: row.song.songName })"
              >
                <LucideGripVertical class="size-5" />
              </button>
            </td>
            <td v-else class="hidden md:table-cell p-2" @click.stop>
              <div class="flex gap-1">
                <div
                  v-if="!store.favoriteSongIds.includes(row.song.songId)"
                  class="opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <FavoriteButton type="song" :song-id="row.song.songId" />
                </div>
                <FavoriteButton
                  v-else
                  type="song"
                  :song-id="row.song.songId"
                />
                <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <AppButton
                    icon-only
                    size="xs"
                    variant="ghost"
                    :title="t('MusicActions.play')"
                    @click="playSong(row.song)"
                  >
                    <LucidePlay class="size-4" />
                  </AppButton>
                  <AppButton
                    icon-only
                    size="xs"
                    variant="ghost"
                    :title="t('SongList.add_to_queue')"
                    @click="queueAddDialog?.add(row.song)"
                  >
                    <LucidePlus class="size-4" />
                  </AppButton>
                  <slot name="row-actions" :song="row.song" />
                  <div
                    v-if="reorderable"
                    class="song-list-drag-handle p-1 rounded cursor-grab active:cursor-grabbing"
                    :class="{ 'pointer-events-none opacity-40': busy }"
                    :title="t('SongList.drag_to_reorder')"
                  >
                    <LucideGripVertical class="size-4" />
                  </div>
                </div>
              </div>
            </td>
          </tr>
        </template>
      </draggable>
    </table>

    <div v-else class="text-center py-10 text-sm text-gray-400">
      <slot name="empty">
        {{ emptyText ?? t('ArtistSongsHoverCard.no_songs') }}
      </slot>
    </div>
    <SongListPlaybackDialog ref="playbackDialog" />
    <SongQueueAddDialog ref="queueAddDialog" />
  </div>
</template>

<style scoped>
.song-checkbox {
  appearance: none;
  display: inline-grid;
  place-items: center;
  vertical-align: middle;
  width: 18px;
  height: 18px;
  border: 1.5px solid #9ca3af;
  border-radius: 5px;
  background: var(--theme-surface, white);
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s;
}

.song-checkbox:hover,
.song-checkbox:checked,
.song-checkbox:indeterminate {
  border-color: #3b82f6;
}

.song-checkbox:focus-visible {
  outline: 2px solid #60a5fa;
  outline-offset: 2px;
}

.song-checkbox:checked,
.song-checkbox:indeterminate {
  background: #3b82f6;
}

.song-checkbox:checked::after {
  content: '';
  width: 6px;
  height: 10px;
  border: solid white;
  border-width: 0 2px 2px 0;
  transform: translateY(-1px) rotate(45deg);
}

.song-checkbox:indeterminate::after {
  content: '';
  width: 10px;
  height: 2px;
  background: white;
  border-radius: 1px;
}

@media (forced-colors: active) {
  .song-checkbox {
    appearance: auto;
  }
}

.song-list-playing-bar {
  width: 2px;
  height: 14px;
  border-radius: 1px;
  background: currentColor;
  transform-origin: bottom;
  animation: song-list-wave 0.8s ease-in-out infinite alternate;
}

.song-list-playing-bar:nth-child(2) {
  animation-delay: -0.35s;
}

.song-list-playing-bar:nth-child(3) {
  animation-delay: -0.6s;
}

@keyframes song-list-wave {
  from { transform: scaleY(0.3); }
  to { transform: scaleY(1); }
}

@media (prefers-reduced-motion: reduce) {
  .song-list-playing-bar {
    animation: none;
  }

  .song-list-playing-bar:nth-child(2) { transform: scaleY(0.6); }
  .song-list-playing-bar:nth-child(3) { transform: scaleY(0.8); }
}
</style>
