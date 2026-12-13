<script setup lang="ts">
import type { FullscreenBackgroundStyle, FullscreenCoverShape, MobileFullscreenLayout, SongListPlayBehavior, SongQueueAddBehavior } from '@/types/player'
import { fullscreenBackgroundOptions, fullscreenCoverOptions } from '@/constants'
import { t } from '@/i18n'
import { useEffectsStore } from '@/store/effects'
import { usePlayerStore } from '@/store/player'

const showEffects = ref(false)
const effects = useEffectsStore()
const player = usePlayerStore()
const {
  enableAudioContext,
  normalizeVolume,
  enableMediaSession,
  songListPlayBehavior,
  mobileFullscreenLayout,
  fullscreenCoverShape,
  effectiveCoverRotation,
  effectiveCoverBorder,
  fullscreenCoverRotation,
  fullscreenCoverBorder,
  immersiveModeEnabled,
  fullscreenBackgroundStyle,
  songQueueAddBehavior,
} = storeToRefs(player)
const normalizationActive = computed(() => enableAudioContext.value && normalizeVolume.value)
const songListPlayOptions: { value: SongListPlayBehavior, label: string }[] = [
  { value: 'ask', get label() {
    return t('Settings.ask_me')
  } },
  { value: 'replace', get label() {
    return t('SongListPlaybackDialog.replace_queue_and_play')
  } },
  { value: 'insert-next', get label() {
    return t('MusicActions.play_next')
  } },
]
const songQueueAddOptions = computed(() => [
  { value: 'ask', label: t('Settings.ask_me') },
  { value: 'insert-next', label: t('SongQueueAddDialog.play_next') },
  { value: 'append', label: t('SongQueueAddDialog.append_to_queue') },
])
const mobileLayoutOptions = [
  { value: 'lyrics', get label() {
    return t('Settings.full_lyrics')
  } },
  { value: 'cover', get label() {
    return t('Settings.cover_and_lyrics')
  } },
]
</script>

<template>
  <section id="settings-player" class="scroll-mt-32 grid gap-4 border-t border-gray-200 dark:border-gray-700 py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8" aria-labelledby="settings-player-heading">
    <h2 id="settings-player-heading" class="font-bold text-xl">
      {{ t('Settings.player') }}
    </h2>
    <div class="min-w-0 space-y-6">
      <div>
        <div class="font-bold text-lg mb-2">
          {{ t('Settings.default_song_playback_action') }}
        </div>
        <RadioGroup
          :aria-label="t('Settings.default_song_playback_action')"
          :options="songListPlayOptions"
          :model-value="songListPlayBehavior"
          @update:model-value="player.setSongListPlayBehavior($event as SongListPlayBehavior)"
        />
      </div>

      <div>
        <div id="song-queue-add-heading" class="font-bold text-lg mb-2">
          {{ t('Settings.default_song_queue_add_action') }}
        </div>
        <RadioGroup
          aria-labelledby="song-queue-add-heading"
          :options="songQueueAddOptions"
          :model-value="songQueueAddBehavior"
          @update:model-value="songQueueAddBehavior = $event as SongQueueAddBehavior"
        />
      </div>

      <div>
        <div class="font-bold text-lg mb-2">
          {{ t('Settings.immersive_mode') }}
        </div>
        <div class="flex items-center gap-3">
          <button
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none"
            :class="immersiveModeEnabled ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
            role="switch"
            :aria-label="t('Settings.enable_immersive_mode_in_the_fullscreen_player')"
            :aria-checked="immersiveModeEnabled"
            @click="player.setImmersiveModeEnabled(!immersiveModeEnabled)"
          >
            <span
              class="pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200"
              :class="immersiveModeEnabled ? 'translate-x-5' : 'translate-x-0'"
            />
          </button>
          <span class="text-sm text-gray-600 dark:text-gray-400">{{ immersiveModeEnabled ? t('Settings.enabled') : t('Settings.disabled') }}</span>
        </div>
        <div class="text-sm text-gray-600 dark:text-gray-400 mt-2">
          {{ t('Settings.automatically_hide_controls_in_the_fullscreen_player') }}
        </div>
      </div>

      <div>
        <div class="font-bold text-lg mb-2">
          {{ t('Settings.player_layout_mobile') }}
        </div>
        <RadioGroup
          :aria-label="t('Settings.player_layout_mobile')"
          :options="mobileLayoutOptions"
          :model-value="mobileFullscreenLayout"
          @update:model-value="player.setMobileFullscreenLayout($event as MobileFullscreenLayout)"
        />
      </div>

      <section aria-labelledby="fullscreen-background-heading">
        <h2 id="fullscreen-background-heading" class="font-bold text-lg mb-2">
          {{ t('Settings.fullscreen_player_background') }}
        </h2>
        <RadioGroup
          aria-labelledby="fullscreen-background-heading"
          :options="fullscreenBackgroundOptions"
          :model-value="fullscreenBackgroundStyle"
          @update:model-value="fullscreenBackgroundStyle = $event as FullscreenBackgroundStyle"
        />
      </section>

      <section aria-labelledby="fullscreen-cover-heading">
        <h2 id="fullscreen-cover-heading" class="font-bold text-lg mb-2">
          {{ t('Settings.fullscreen_player_cover') }}
        </h2>
        <RadioGroup
          aria-labelledby="fullscreen-cover-heading"
          :options="fullscreenCoverOptions"
          :model-value="fullscreenCoverShape"
          @update:model-value="player.setFullscreenCoverShape($event as FullscreenCoverShape)"
        />

        <div v-if="fullscreenCoverShape !== 'square'" class="mt-4 space-y-4">
          <div>
            <div class="font-medium text-sm mb-2">
              {{ t('Settings.rotate_cover_during_playback') }}
            </div>
            <div class="flex items-center gap-3">
              <button
                class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                :class="effectiveCoverRotation ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
                role="switch"
                :aria-label="t('Settings.rotate_cover_during_playback')"
                :aria-checked="effectiveCoverRotation"
                :disabled="fullscreenCoverShape === 'vinyl'"
                @click="fullscreenCoverRotation = !fullscreenCoverRotation"
              >
                <span
                  class="pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200"
                  :class="effectiveCoverRotation ? 'translate-x-5' : 'translate-x-0'"
                />
              </button>
              <span class="text-sm text-gray-600 dark:text-gray-400">{{ effectiveCoverRotation ? t('Settings.enabled') : t('Settings.disabled') }}</span>
            </div>
          </div>

          <div>
            <div class="font-medium text-sm mb-2">
              {{ t('Settings.cover_border') }}
            </div>
            <div class="flex items-center gap-3">
              <button
                class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                :class="effectiveCoverBorder ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
                role="switch"
                :aria-label="t('Settings.cover_border')"
                :aria-checked="effectiveCoverBorder"
                :disabled="fullscreenCoverShape === 'vinyl'"
                @click="fullscreenCoverBorder = !fullscreenCoverBorder"
              >
                <span
                  class="pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200"
                  :class="effectiveCoverBorder ? 'translate-x-5' : 'translate-x-0'"
                />
              </button>
              <span class="text-sm text-gray-600 dark:text-gray-400">{{ effectiveCoverBorder ? t('Settings.enabled') : t('Settings.disabled') }}</span>
            </div>
          </div>
        </div>
      </section>

      <div>
        <div class="font-bold text-lg mb-2">
          Media Session API
        </div>
        <div class="flex items-center gap-3">
          <button
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none"
            :class="enableMediaSession ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
            role="switch"
            :aria-label="t('Settings.enable_media_session_api')"
            :aria-checked="enableMediaSession"
            @click="player.setMediaSessionEnabled(!enableMediaSession)"
          >
            <span
              class="pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200"
              :class="enableMediaSession ? 'translate-x-5' : 'translate-x-0'"
            />
          </button>
          <span class="text-sm text-gray-600 dark:text-gray-400">{{ enableMediaSession ? t('Settings.enabled') : t('Settings.disabled') }}</span>
        </div>
        <div class="text-sm text-gray-600 dark:text-gray-400 mt-2">
          {{ t('Settings.show_song_details_playback_progress_and_controls_in_system') }}
        </div>
      </div>

      <div>
        <div class="font-bold text-lg mb-2">
          AudioContext API
        </div>
        <div class="flex items-center gap-3">
          <button
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none"
            :class="enableAudioContext ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
            role="switch"
            :aria-checked="enableAudioContext"
            @click="player.setAudioContextEnabled(!enableAudioContext)"
          >
            <span
              class="pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200"
              :class="enableAudioContext ? 'translate-x-5' : 'translate-x-0'"
            />
          </button>
          <span class="text-sm text-gray-600 dark:text-gray-400">{{ enableAudioContext ? t('Settings.enabled') : t('Settings.disabled') }}</span>
        </div>
        <div class="text-sm text-gray-600 dark:text-gray-400 mt-2">
          {{ t('Settings.disable_this_api_for_background_playback_on_ios') }}<br>{{ t('Settings.spectrum_visualization_and_related_features_are_unavailable_when_disabled') }}
        </div>
      </div>

      <div>
        <div class="font-bold text-lg mb-2">
          {{ t('Settings.volume_normalization') }}
        </div>
        <div class="flex items-center gap-3">
          <button
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            :class="normalizationActive ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
            role="switch"
            :aria-label="t('Settings.volume_normalization')"
            :aria-describedby="!enableAudioContext ? 'normalization-unavailable' : undefined"
            :disabled="!enableAudioContext"
            :aria-checked="normalizationActive"
            @click="player.setNormalization(!normalizeVolume)"
          >
            <span
              class="pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200"
              :class="normalizationActive ? 'translate-x-5' : 'translate-x-0'"
            />
          </button>
          <span class="text-sm text-gray-600 dark:text-gray-400">{{ normalizationActive ? t('Settings.enabled') : t('Settings.disabled') }}</span>
        </div>
        <div v-if="!enableAudioContext" id="normalization-unavailable" class="text-sm text-gray-600 dark:text-gray-400 mt-2">
          {{ t('Settings.volume_normalization_unavailable') }}
        </div>
      </div>

      <button class="flex w-full cursor-pointer items-center gap-2 text-left" aria-haspopup="dialog" @click="showEffects = true">
        <span class="flex-1 text-lg font-bold">{{ t('Effects.title') }}</span>
        <span class="max-w-1/2 truncate text-sm text-gray-600 dark:text-gray-400">
          {{ !enableAudioContext ? t('PlayerInfo.needs_context') : !effects.enabled ? t('Settings.disabled') : effects.eq ? effects.name : t('Settings.enabled') }}
        </span>
        <LucideChevronRight class="size-4" />
      </button>
      <PlayerEffects v-model="showEffects" />
      <PlayerSpectrumSettings />
    </div>
  </section>
</template>
