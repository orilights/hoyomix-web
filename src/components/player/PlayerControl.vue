<script setup lang="ts">
import { t } from '@/i18n'
import { useMediaSourceStore } from '@/store/media-source'
import { usePlayerStore } from '@/store/player'
import { formatDuration } from '@/utils/time'

const props = defineProps<{ light?: boolean }>()

const mediaSource = useMediaSourceStore()
const player = usePlayerStore()
const { currentTime, duration, bufferedEnd } = storeToRefs(player)
const skipButtonColors = computed(() => props.light ? 'text-gray-600 hover:text-gray-900' : 'text-gray-400 hover:text-white')
</script>

<template>
  <div class="flex flex-col items-center gap-1" :class="light ? 'text-gray-600' : 'text-white/50'">
    <div class="flex items-center gap-4">
      <Tooltip :content="t('MusicActions.previous_song')" placement="top" align="center">
        <button
          :aria-label="t('MusicActions.previous_song')"
          :disabled="!mediaSource.canPlay || (player.playMode === 'shuffle' && !player.hasPrev)"
          class="transition-colors cursor-pointer p-1 disabled:opacity-40 disabled:cursor-not-allowed"
          :class="skipButtonColors"
          @click="player.playPrev()"
        >
          <LucideSkipBack class="size-5" fill="currentColor" />
        </button>
      </Tooltip>

      <PlayerPlayBtn :light="light" />

      <Tooltip :content="t('MusicActions.next_song')" placement="top" align="center">
        <button
          :aria-label="t('MusicActions.next_song')"
          class="transition-colors cursor-pointer p-1"
          :class="skipButtonColors"
          :disabled="!mediaSource.canPlay" @click="player.playNext()"
        >
          <LucideSkipForward class="size-5" fill="currentColor" />
        </button>
      </Tooltip>
    </div>

    <div class="w-full max-w-[600px] flex items-center gap-2">
      <span class="text-xs w-10 text-right shrink-0">
        {{ formatDuration(Math.floor(currentTime)) }}
      </span>
      <PlayerProgress
        :current-time="currentTime"
        :duration="duration"
        :buffered-end="bufferedEnd"
        :light="light"
        class="flex-1"
        @seek="player.seek"
      />
      <span class="text-xs w-10 shrink-0">
        {{ formatDuration(Math.floor(duration)) }}
      </span>
    </div>
  </div>
</template>
