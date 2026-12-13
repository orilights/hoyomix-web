<script setup lang="ts">
import type { LyricsSource } from '@/types/player'
import LyricsSettingsPreview from '@/components/player/LyricsSettingsPreview.vue'
import { lyricsFontSizeRange, lyricsFontWeightRange } from '@/constants'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'

const player = usePlayerStore()
const { lyricsSource, useWordLyrics, lyricsFontSize, lyricsFontWeight, lyricsOffset, lyricsPerspective } = storeToRefs(player)

function changeLyricsOffset(event: Event) {
  const input = event.target as HTMLInputElement
  player.setLyricsOffset(input.valueAsNumber)
  input.value = String(Number(lyricsOffset.value.toFixed(3)))
}
const lyricsSourceOptions = [
  { value: 'ncm', get label() {
    return t('Settings.netease_cloud_music')
  } },
  { value: 'qq', get label() {
    return t('Settings.qq_music')
  } },
]
</script>

<template>
  <section id="settings-lyrics" class="scroll-mt-32 grid gap-4 border-t border-gray-200 dark:border-gray-700 py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8" aria-labelledby="settings-lyrics-heading">
    <h2 id="settings-lyrics-heading" class="font-bold text-xl">
      {{ t('Settings.lyrics') }}
    </h2>
    <div class="space-y-6">
      <div>
        <div class="font-bold text-lg mb-2">
          {{ t('Settings.lyrics_source') }}
        </div>
        <RadioGroup
          :aria-label="t('Settings.lyrics_source')"
          :options="lyricsSourceOptions"
          :model-value="lyricsSource"
          @update:model-value="player.setLyricsSource($event as LyricsSource)"
        />
        <div class="text-sm text-gray-600 dark:text-gray-400 mt-2">
          {{ t('Settings.prefer_lyrics_from_the_selected_platform') }}
        </div>
      </div>
      <div>
        <div class="font-bold text-lg mb-2">
          {{ t('Settings.use_word_lyrics') }}
        </div>
        <div class="flex items-center gap-3">
          <button
            type="button" role="switch" :aria-label="t('Settings.use_word_lyrics')" :aria-checked="useWordLyrics"
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-blue-500"
            :class="useWordLyrics ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
            @click="useWordLyrics = !useWordLyrics"
          >
            <span class="pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200" :class="useWordLyrics ? 'translate-x-5' : 'translate-x-0'" />
          </button>
          <span class="text-sm text-gray-600 dark:text-gray-400">{{ useWordLyrics ? t('Settings.enabled') : t('Settings.disabled') }}</span>
        </div>
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
          {{ t('Settings.word_lyrics_preference') }}
        </p>
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
          {{ t('Settings.word_lyrics_source') }}
          <a href="https://github.com/amll-dev/amll-ttml-db" target="_blank" rel="noopener noreferrer" class="text-blue-600 dark:text-blue-400 hover:underline">AMLL TTML DataBase</a>
        </p>
      </div>
      <section aria-labelledby="lyrics-font-heading">
        <div class="mb-2 flex items-center justify-between gap-3">
          <h3 id="lyrics-font-heading" class="font-bold text-lg">
            {{ t('Settings.lyrics_font_settings') }}
          </h3>
          <button
            type="button"
            class="min-h-8 cursor-pointer text-right text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            @click="player.resetLyricsFont()"
          >
            {{ t('Settings.reset_lyrics_font_style') }}
          </button>
        </div>
        <div class="grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-gray-200 bg-white/60 p-4 sm:grid-cols-2 dark:border-gray-700 dark:bg-[var(--theme-surface)]/60">
          <div>
            <label for="lyrics-font-size" class="flex justify-between gap-2 text-sm">
              {{ t('Settings.lyrics_font_size') }}
              <span class="text-gray-600 dark:text-gray-400 tabular-nums" aria-hidden="true">{{ lyricsFontSize }} px</span>
            </label>
            <input
              id="lyrics-font-size" v-model.number="lyricsFontSize" type="range"
              :min="lyricsFontSizeRange.min" :max="lyricsFontSizeRange.max" :aria-valuetext="`${lyricsFontSize} px`"
              class="h-8 w-full cursor-pointer accent-blue-500"
            >
          </div>
          <div>
            <label for="lyrics-font-weight" class="flex justify-between gap-2 text-sm">
              {{ t('Settings.lyrics_font_weight') }}
              <span class="text-gray-600 dark:text-gray-400 tabular-nums" aria-hidden="true">{{ lyricsFontWeight }}</span>
            </label>
            <input
              id="lyrics-font-weight" v-model.number="lyricsFontWeight" type="range"
              :min="lyricsFontWeightRange.min" :max="lyricsFontWeightRange.max" :step="lyricsFontWeightRange.step"
              class="h-8 w-full cursor-pointer accent-blue-500"
            >
          </div>
          <LyricsSettingsPreview class="min-w-0 sm:col-span-2" />
        </div>
      </section>
      <div class="max-w-xs">
        <label for="lyrics-offset" class="block text-lg font-bold mb-2">
          {{ t('Settings.lyrics_time_offset') }}
        </label>
        <input
          id="lyrics-offset" :value="Number(lyricsOffset.toFixed(3))" type="number" step="0.1"
          aria-describedby="lyrics-offset-help"
          class="w-28 h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-black/5 dark:bg-white/5 px-3 tabular-nums focus-visible:outline-blue-500"
          @change="changeLyricsOffset" @keydown.enter="($event.target as HTMLInputElement).blur()"
        >
        <p id="lyrics-offset-help" class="mt-2 text-sm text-gray-600 dark:text-gray-400">
          {{ t('Settings.lyrics_time_offset_help') }}
        </p>
      </div>
      <div>
        <div id="lyrics-perspective-label" class="font-bold text-lg mb-2">
          {{ t('Settings.lyrics_perspective') }}
        </div>
        <button
          type="button" role="switch" aria-labelledby="lyrics-perspective-label" :aria-checked="lyricsPerspective"
          class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-blue-500"
          :class="lyricsPerspective ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
          @click="lyricsPerspective = !lyricsPerspective"
        >
          <span class="pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200" :class="lyricsPerspective ? 'translate-x-5' : 'translate-x-0'" />
        </button>
      </div>
    </div>
  </section>
</template>
