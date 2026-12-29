<script setup lang="ts">
import { t } from '@/i18n'
import { useMediaSourceStore } from '@/store/media-source'
import { usePlayerStore } from '@/store/player'

defineProps<{ light?: boolean }>()

const mediaSource = useMediaSourceStore()
const player = usePlayerStore()
const { isPlaying, isLoading } = storeToRefs(player)

const playBtnTip = computed(() => {
  if (isLoading.value)
    return t('PlayerPlayBtn.loading_please_wait')
  return isPlaying.value ? t('PlayerPlayBtn.pause') : t('MusicActions.play')
})
</script>

<template>
  <Tooltip :content="playBtnTip" placement="top" align="center">
    <button
      :aria-label="playBtnTip"
      class="rounded-full p-2 transition-colors cursor-pointer"
      :class="light ? 'text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200' : 'text-white bg-white/10 hover:bg-white/20'"
      :disabled="!mediaSource.canPlay" @click="player.togglePlay()"
    >
      <LucideLoader2 v-if="isLoading" class="size-5 animate-spin" />
      <LucidePlay v-else-if="!isPlaying" class="size-5" fill="currentColor" />
      <LucidePause v-else class="size-5" fill="currentColor" stroke-width="0.5" />
    </button>
  </Tooltip>
</template>
