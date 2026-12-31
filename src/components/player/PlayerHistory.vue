<script setup lang="ts">
import { useTimestamp, useVirtualList } from '@vueuse/core'
import { t } from '@/i18n'
import { usePlayHistoryStore } from '@/store/play-history'
import { usePlayerStore } from '@/store/player'
import { getCoverUrl } from '@/utils/resources'
import { formatDateTime, formatRelativeTime } from '@/utils/time'

const player = usePlayerStore()
const history = usePlayHistoryStore()
const { entries } = storeToRefs(history)
const now = useTimestamp({ interval: 30000 })
const rowHeight = 56
const { list, containerProps, wrapperProps } = useVirtualList(entries, { itemHeight: rowHeight, overscan: 6 })
</script>

<template>
  <div v-bind="containerProps" class="history-list flex-1 min-h-0 overscroll-contain" tabindex="0">
    <div v-if="entries.length" v-bind="wrapperProps">
      <div
        v-for="{ data: { song, playedAt } } in list" :key="song.songId"
        class="group flex items-center gap-2 px-4 hover:bg-white/5 transition-colors"
        :class="{ 'bg-white/10': song.songId === player.currentSong?.songId }"
        :style="{ height: `${rowHeight}px` }"
      >
        <button
          type="button"
          class="flex flex-1 min-w-0 h-full items-center gap-3 cursor-pointer text-left focus-visible:outline-blue-400"
          @click="player.playFromHistory(song)"
        >
          <LazyImg class="size-10 rounded" alt="" :src="getCoverUrl(song.albumPlatforms, '96px', song.albumCoverUrl)" />
          <span class="min-w-0 flex-1">
            <span class="block text-sm truncate" :class="song.songId === player.currentSong?.songId ? 'text-blue-400' : 'text-white'">{{ song.songName }}</span>
            <span class="block text-xs text-white/50 truncate">{{ song.albumName }}</span>
          </span>
          <span class="shrink-0 text-xs text-white/50" :title="formatDateTime(playedAt)">{{ formatRelativeTime(playedAt, now) }}</span>
        </button>
        <AppButton
          icon-only size="sm" variant="dark"
          class="shrink-0 text-white/40 hover:text-red-400 md:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
          :aria-label="t('PlayerPlaylist.remove_history', { name: song.songName })"
          :title="t('PlayerPlaylist.remove_history', { name: song.songName })"
          @click="history.remove(song.songId)"
        >
          <LucideX class="size-4" />
        </AppButton>
      </div>
    </div>
    <p v-else class="mt-16 text-center text-white/50">
      {{ t('PlayerPlaylist.empty_history') }}
    </p>
  </div>
</template>

<style scoped>
.history-list {
  --theme-scrollbar: rgb(255 255 255 / 0.25);
  --theme-scrollbar-hover: rgb(255 255 255 / 0.4);
  --theme-scrollbar-active: rgb(255 255 255 / 0.5);
}
</style>
