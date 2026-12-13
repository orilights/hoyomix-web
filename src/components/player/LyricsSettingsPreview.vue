<script setup lang="ts">
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'
import { findLrcLineIndex, LRC_LEAD_SECONDS } from '@/utils/lyric'
import PlayerLyrics from './PlayerLyrics.vue'

const player = usePlayerStore()
const previewTime = 4.5
const previewLines = computed(() => t('Settings.lyrics_preview_sample').split('\n').map((text, index) => ({
  text,
  time: index * 2.5,
})))
const previewLineIndex = computed(() => findLrcLineIndex(previewLines.value, previewTime + LRC_LEAD_SECONDS + player.lyricsOffset))
</script>

<template>
  <div>
    <h4 class="mb-2 text-sm font-medium">
      {{ t('Settings.lyrics_preview') }}
    </h4>
    <div class="h-60 overflow-hidden rounded-xl bg-slate-900 text-white">
      <PlayerLyrics :parsed-lyrics="previewLines" :current-line-index="previewLineIndex" :show-translation="false" has-timestamp preview />
    </div>
  </div>
</template>
