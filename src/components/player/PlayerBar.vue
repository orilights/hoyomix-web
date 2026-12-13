<script setup lang="ts">
import type { PlayMode } from '@/types/player'
import { useMediaQuery } from '@vueuse/core'
import { usePlayerLyrics } from '@/composables/usePlayerLyrics'
import { audioQualityOptions } from '@/constants'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'
import { useThemeStore } from '@/store/theme'
import { isIOS } from '@/utils/client'

const isMobileViewport = useMediaQuery('(max-width: 767px)')
const player = usePlayerStore()
const {
  currentSong,
  playlist,
  currentIndex,
  isPlaying,
  currentTime,
  lyricData,
  lyricsOffset,
  volume,
  playMode,
  quality,
  isFullscreen,
  isImmersive,
  immersiveControlsVisible,
  showPlaylist,
  availableQualities,
} = storeToRefs(player)

const theme = useThemeStore()
const light = computed(() => !isFullscreen.value && player.playerBarTheme !== 'dark' && !theme.isDark)
const buttonVariant = computed(() => light.value ? 'ghost' : 'dark')

const { parsedLyrics, hasTimestamp, currentLineIndex } = usePlayerLyrics({
  lyricData,
  lyricTranslation: '',
  currentTime,
  lyricsOffset,
})
const currentLyric = computed(() => {
  if (!isPlaying.value || !hasTimestamp.value || !currentSong.value)
    return null
  const line = parsedLyrics.value[currentLineIndex.value]
  return line ? { key: `${currentSong.value.songId}:${currentLineIndex.value}`, text: line.text } : null
})

const showVolumeSlider = ref(false)
const volumeBeforeMute = ref(0.8)

function toggleMute() {
  if (volume.value > 0) {
    volumeBeforeMute.value = volume.value
    player.setVolume(0)
  }
  else {
    player.setVolume(volumeBeforeMute.value || 0.5)
  }
}

function onVolumeWheel(e: WheelEvent) {
  e.preventDefault()
  const delta = e.deltaY > 0 ? -0.05 : 0.05
  player.setVolume(volume.value + delta)
}

const playModeTip = computed(() => {
  const map: Record<PlayMode, string> = {
    sequential: t('PlayerBar.play_in_order'),
    loop: t('PlayerBar.repeat_all'),
    single: t('PlayerBar.repeat_one'),
    shuffle: t('DesktopSidebar.shuffle'),
  }
  return map[playMode.value]
})

const qualityOptions = computed(() =>
  audioQualityOptions.map(opt => ({
    label: opt.label,
    desc: opt.desc,
    disabled: !availableQualities.value.has(opt.value),
    value: opt.value,
  })),
)

function selectQuality(value: string | number) {
  const option = qualityOptions.value.find(item => item.value === value)
  if (option && !option.disabled)
    void player.switchQuality(option.value)
}

let swipeStart: Touch | undefined
let swipeAxis: 'x' | 'y' | undefined
const swipeOffset = ref(0)
const swipeTransition = ref(false)
const swipeActive = ref(false)

const prevSong = computed(() => {
  if (playMode.value === 'shuffle')
    return player.shufflePrevSong
  if (playlist.value.length === 0 || playMode.value === 'single')
    return null
  const idx = playMode.value === 'loop'
    ? (currentIndex.value - 1 + playlist.value.length) % playlist.value.length
    : currentIndex.value > 0 ? currentIndex.value - 1 : null
  return idx !== null ? playlist.value[idx] : null
})

const nextSong = computed(() => {
  if (playMode.value === 'shuffle')
    return player.shuffleNextSong
  if (playlist.value.length === 0 || playMode.value === 'single')
    return null
  const idx = playMode.value === 'loop'
    ? (currentIndex.value + 1) % playlist.value.length
    : currentIndex.value < playlist.value.length - 1 ? currentIndex.value + 1 : null
  return idx !== null ? playlist.value[idx] : null
})

function onBarTouchStart(e: TouchEvent) {
  if (!isMobileViewport.value)
    return
  if (e.touches.length !== 1) {
    onBarTouchCancel()
    return
  }
  if (swipeTransition.value || swipeActive.value)
    return
  swipeStart = e.touches[0]
  swipeAxis = undefined
}

function onBarTouchMove(e: TouchEvent) {
  if (!swipeStart)
    return
  const deltaX = e.touches[0].clientX - swipeStart.clientX
  const deltaY = e.touches[0].clientY - swipeStart.clientY
  if (!swipeAxis) {
    if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 8)
      return
    swipeAxis = Math.abs(deltaX) > Math.abs(deltaY) ? 'x' : 'y'
  }
  e.preventDefault()
  if (swipeAxis === 'x') {
    swipeActive.value = true
    swipeOffset.value = deltaX
  }
}

function resetBarSwipe() {
  if (swipeOffset.value === 0) {
    swipeActive.value = false
    return
  }
  swipeTransition.value = true
  swipeOffset.value = 0
  setTimeout(() => {
    swipeTransition.value = false
    swipeActive.value = false
  }, 300)
}

function onBarTouchCancel() {
  if (!swipeStart)
    return
  swipeStart = undefined
  resetBarSwipe()
}

function onBarTouchEnd(e: TouchEvent) {
  if (!swipeStart)
    return
  const deltaY = e.changedTouches[0].clientY - swipeStart.clientY
  swipeStart = undefined
  if (swipeAxis === 'y' && deltaY < -80 && isMobileViewport.value && currentSong.value) {
    player.setFullscreen(true)
    return
  }
  if (swipeAxis !== 'x' || Math.abs(swipeOffset.value) < 60 || (swipeOffset.value > 0 && playMode.value === 'shuffle' && !player.hasPrev)) {
    resetBarSwipe()
    return
  }
  const direction = swipeOffset.value < 0 ? 'next' : 'prev'
  swipeTransition.value = true
  swipeOffset.value = direction === 'next' ? -window.innerWidth : window.innerWidth
  setTimeout(() => {
    if (direction === 'next')
      player.playNext()
    else
      player.playPrev()
    swipeTransition.value = false
    swipeOffset.value = 0
    setTimeout(() => {
      swipeActive.value = false
    }, 50)
  }, 300)
}

onMounted(() => {
  if (currentSong.value) {
    player.fetchLyric()
  }
})
</script>

<template>
  <Transition name="player-bar">
    <div
      v-show="!(isMobileViewport && isFullscreen) && (!isImmersive || immersiveControlsVisible)"
      class="fixed bottom-0 left-0 right-0 z-60"
    >
      <div
        class="backdrop-blur-xl border-t transition-colors"
        :class="light
          ? 'bg-slate-50/90 border-slate-200/80'
          : [isFullscreen ? 'bg-gray-900/20' : 'bg-gray-900/95', 'border-white/10']"
      >
        <div
          class="h-[72px] relative"
          :class="{ 'overflow-hidden': swipeActive, 'touch-none': isMobileViewport }"
          @touchstart="onBarTouchStart"
          @touchmove="onBarTouchMove"
          @touchend="onBarTouchEnd"
          @touchcancel="onBarTouchCancel"
        >
          <div
            v-if="isMobileViewport && swipeActive"
            class="absolute inset-0 flex items-center px-4"
            :style="{
              transform: `translateX(calc(-100% + ${swipeOffset}px))`,
              transition: swipeTransition ? 'transform 0.3s ease' : undefined,
            }"
          >
            <PlayerBarSongInfo :song="prevSong" :light="light" />
          </div>

          <div
            v-if="isMobileViewport && swipeActive"
            class="absolute inset-0 flex items-center px-4"
            :style="{
              transform: `translateX(calc(100% + ${swipeOffset}px))`,
              transition: swipeTransition ? 'transform 0.3s ease' : undefined,
            }"
          >
            <PlayerBarSongInfo :song="nextSong" :light="light" />
          </div>

          <div
            class="absolute inset-0 flex items-center px-4 gap-4"
            :style="{
              transform: swipeOffset !== 0 ? `translateX(${swipeOffset}px)` : undefined,
              transition: swipeTransition ? 'transform 0.3s ease' : undefined,
            }"
          >
            <PlayerBarSongInfo
              :song="currentSong"
              :lyric="currentLyric"
              :light="light"
              :mobile="isMobileViewport"
              :disabled="swipeActive"
              :class="{ 'min-w-0 flex-1 md:flex-none md:max-w-[240px] md:w-[240px] xl:flex-1 xl:max-w-none xl:w-auto': !swipeActive }"
            />

            <div v-if="!isMobileViewport" class="flex-1 shrink-0 xl:flex-none xl:w-[600px]">
              <PlayerControl :light="light" />
            </div>

            <Transition name="fade">
              <div
                v-show="!swipeActive"
                class="flex items-center gap-1 md:gap-2 shrink-0 md:shrink md:w-[240px] ml-auto justify-end xl:flex-1 xl:min-w-0 xl:w-auto"
              >
                <AppSelect
                  v-if="!isMobileViewport"
                  :model-value="quality"
                  :options="qualityOptions"
                  :aria-label="t('Settings.audio_quality')"
                  :title="t('Settings.audio_quality')"
                  placement="top"
                  dark
                  class="text-xs font-bold px-2 py-1 rounded border shrink-0"
                  :class="light
                    ? (quality === 9 ? 'text-amber-800 border-amber-600/50 hover:bg-amber-100' : 'text-gray-700 border-gray-400/60 hover:bg-gray-500/10')
                    : (quality === 9 ? 'text-amber-400 border-amber-400/50 hover:bg-amber-400/10' : 'text-white/60 border-white/30 hover:bg-white/10')"
                  @update:model-value="selectQuality"
                >
                  <template #trigger="{ label }">
                    {{ label }}
                  </template>
                </AppSelect>

                <FavoriteButton
                  v-if="currentSong"
                  type="song"
                  :song-id="currentSong.songId"
                  size="md"
                  :dark="!light"
                />

                <Tooltip :content="playModeTip" placement="top" align="center">
                  <AppButton
                    icon-only
                    :variant="buttonVariant"
                    :title="playModeTip"
                    :aria-label="playModeTip"
                    @click="player.togglePlayMode()"
                  >
                    <LucideListEnd v-if="playMode === 'sequential'" class="size-4" />
                    <LucideRepeat v-else-if="playMode === 'loop'" class="size-4" />
                    <LucideRepeat1 v-else-if="playMode === 'single'" class="size-4" />
                    <LucideShuffle v-else class="size-4" />
                  </AppButton>
                </Tooltip>

                <div v-if="!isMobileViewport && !isIOS()" class="relative" @wheel.prevent="onVolumeWheel">
                  <AppButton
                    icon-only
                    :variant="buttonVariant"
                    :aria-label="volume > 0 ? t('PlayerBar.mute') : t('PlayerBar.unmute')"
                    @click="toggleMute"
                    @mouseenter="showVolumeSlider = true"
                    @mouseleave="showVolumeSlider = false"
                  >
                    <LucideVolume2 v-if="volume > 0" class="size-4" />
                    <LucideVolumeX v-else class="size-4" />
                  </AppButton>
                  <Transition name="volume-panel">
                    <div
                      v-show="showVolumeSlider"
                      class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-gray-800 rounded-lg p-3 shadow-xl"
                      @mouseenter="showVolumeSlider = true"
                      @mouseleave="showVolumeSlider = false"
                    >
                      <div class="h-24 flex justify-center">
                        <input
                          type="range"
                          :value="volume"
                          min="0"
                          max="1"
                          step="0.01"
                          class="volume-slider"
                          @input="player.setVolume(Number(($event.target as HTMLInputElement).value))"
                        >
                      </div>
                    </div>
                  </Transition>
                </div>

                <Tooltip :content="t('PlayerBar.queue')" placement="top" align="center">
                  <AppButton
                    icon-only
                    :variant="buttonVariant"
                    :aria-label="t('PlayerBar.queue')"
                    :aria-pressed="showPlaylist"
                    @click="showPlaylist = !showPlaylist"
                  >
                    <LucideListVideo class="size-4" :class="showPlaylist ? (light ? 'text-blue-600' : 'text-blue-400') : undefined" />
                  </AppButton>
                </Tooltip>
              </div>
            </Transition>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.volume-slider {
  writing-mode: vertical-lr;
  direction: rtl;
  appearance: slider-vertical;
  width: 4px;
  height: 100%;
  color-scheme: dark;
  accent-color: white;
}

.player-bar-enter-active,
.player-bar-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}
.player-bar-enter-from,
.player-bar-leave-to {
  transform: translateY(100%);
  opacity: 0;
}
.player-bar-enter-to,
.player-bar-leave-from {
  transform: translateY(0);
  opacity: 1;
}

.volume-panel-enter-active,
.volume-panel-leave-active {
  transition: opacity 0.2s ease, translate 0.2s ease;
}
.volume-panel-enter-from,
.volume-panel-leave-to {
  opacity: 0;
  translate: 0 4px;
}
</style>
