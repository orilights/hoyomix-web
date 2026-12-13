<script setup lang="ts">
import { useElementSize, useFullscreen, useMediaQuery } from '@vueuse/core'
import { usePlayerImmersive } from '@/composables/usePlayerImmersive'
import { usePlayerLyrics } from '@/composables/usePlayerLyrics'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'
import { getCoverUrl } from '@/utils/resources'

const router = useRouter()
const player = usePlayerStore()
const {
  currentSong,
  isPlaying,
  currentTime,
  duration,
  bufferedEnd,
  isFullscreen,
  isImmersive,
  immersiveControlsVisible,
  lyricData,
  lyricTranslation,
  showTranslation,
  showFullscreenLyrics,
  spectrumActive,
  lyricsOffset,
  fullscreenCoverShape,
  effectiveCoverRotation,
  effectiveCoverBorder,
} = storeToRefs(player)

const isRoundCover = computed(() => fullscreenCoverShape.value !== 'square')
const coverFrameClasses = computed(() => ({
  'fullscreen-cover-border': isRoundCover.value && effectiveCoverBorder.value,
  'fullscreen-cover-vinyl': fullscreenCoverShape.value === 'vinyl',
}))
const coverArtClasses = computed(() => ({
  'fullscreen-cover-art': isRoundCover.value && effectiveCoverBorder.value,
  'fullscreen-cover-spin': isRoundCover.value && effectiveCoverRotation.value,
  'fullscreen-cover-spin-paused': !isPlaying.value,
}))
const showSleepTimer = ref(false)
const showPlayerInfo = ref(false)
const showEffects = ref(false)
const isMobileViewport = useMediaQuery('(max-width: 767px)')
const playerMenuTriggerRef = ref<HTMLButtonElement | null>(null)
const playerMenuId = useId()
const headerStartRef = ref<HTMLElement | null>(null)
const headerEndRef = ref<HTMLElement | null>(null)
const { width: headerStartWidth } = useElementSize(headerStartRef)
const { width: headerEndWidth } = useElementSize(headerEndRef)
const headerColumns = computed(() => {
  const sideWidth = Math.max(headerStartWidth.value, headerEndWidth.value)
  return `minmax(${sideWidth}px, 1fr) minmax(0, auto) minmax(${sideWidth}px, 1fr)`
})

const isLocalDev = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
const showCoverViewport = ref(false)
const coverViewportCanvas = ref<HTMLCanvasElement | null>(null)
const background = useTemplateRef('background')
const coverMenu = useTemplateRef('coverMenu')
const desktopMenu = useTemplateRef('desktopMenu')
const mobileMenu = useTemplateRef('mobileMenu')
const showPlayerMenu = computed((): boolean => !!(mobileMenu.value?.visible || desktopMenu.value?.visible))
const panelOpen = computed(() => showPlayerMenu.value || !!coverMenu.value?.visible || showSleepTimer.value || showPlayerInfo.value || showEffects.value)
const { onImmersiveActivity, onImmersiveMovement } = usePlayerImmersive(isMobileViewport, panelOpen)

function closeCoverMenu() {
  coverMenu.value?.cancelCoverPress()
  coverMenu.value?.closeCoverMenu()
}

function closePlayerMenu() {
  mobileMenu.value?.closePlayerMenu(false)
  desktopMenu.value?.closePlayerMenu(false)
}

function closeMenus() {
  closeCoverMenu()
  closePlayerMenu()
}

watch(isMobileViewport, closeMenus)
watch([isFullscreen, currentSong], ([fullscreen, song]) => {
  if (!fullscreen || !song) {
    closeMenus()
    showSleepTimer.value = false
    showPlayerInfo.value = false
    showEffects.value = false
  }
})

async function openPlayerDialog(dialog: 'effects' | 'info') {
  // 先将焦点还给菜单按钮，弹窗关闭时可返回原处。
  await nextTick()
  if (isFullscreen.value && currentSong.value)
    (dialog === 'effects' ? showEffects : showPlayerInfo).value = true
}

const coverUrl = computed(() => {
  if (!currentSong.value)
    return ''
  return getCoverUrl(currentSong.value.albumPlatforms, '800px', currentSong.value.albumCoverUrl)
})
const transformPosition = ref('')
const {
  isFullscreen: isPageFullscreen,
  isSupported: isPageFullscreenSupported,
  toggle: togglePageFullscreen,
} = useFullscreen()

const { parsedLyrics, hasTimestamp, currentLineIndex, hasTranslation, wordLyricAuthors } = usePlayerLyrics({
  lyricData,
  lyricTranslation,
  currentTime,
  lyricsOffset,
})

function close() {
  player.setFullscreen(false)
}

function toSong() {
  if (!currentSong.value)
    return
  player.setFullscreen(false)
  router.push({ name: 'MusicInfo', params: { albumId: currentSong.value.albumId, musicId: currentSong.value.songId } })
}

function toAlbum() {
  if (!currentSong.value)
    return
  player.setFullscreen(false)
  router.push({ name: 'AlbumInfo', params: { id: currentSong.value.albumId } })
}

const touchStartY = ref(0)
const dragOffset = ref(0)
const snapBack = ref(false)
let resetPositionTimer: ReturnType<typeof setTimeout> | undefined
let snapBackTimer: ReturnType<typeof setTimeout> | undefined

onUnmounted(() => {
  clearTimeout(resetPositionTimer)
  clearTimeout(snapBackTimer)
})

function onHeaderTouchStart(e: TouchEvent) {
  snapBack.value = false
  touchStartY.value = e.touches[0].clientY
}

function onHeaderTouchMove(e: TouchEvent) {
  dragOffset.value = Math.max(0, e.touches[0].clientY - touchStartY.value)
}

function onHeaderTouchEnd(cancelled = false) {
  if (!cancelled && dragOffset.value > 80) {
    transformPosition.value = `${dragOffset.value}px`
    dragOffset.value = 0
    nextTick(() => {
      close()
    })
    clearTimeout(resetPositionTimer)
    resetPositionTimer = setTimeout(() => {
      transformPosition.value = ''
    }, 400)
  }
  else if (dragOffset.value > 0) {
    snapBack.value = true
    dragOffset.value = 0
    clearTimeout(snapBackTimer)
    snapBackTimer = setTimeout(() => {
      snapBack.value = false
    }, 300)
  }
}
</script>

<template>
  <Transition name="fullscreen-player">
    <div
      v-if="isFullscreen && currentSong"
      class="fixed inset-0 z-50 flex flex-col md:pb-[72px]"
      :style="{
        transform: dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined,
        transition: snapBack ? 'transform 0.3s ease' : undefined,
      }"
      @mousemove="onImmersiveMovement"
      @touchstart="onImmersiveMovement"
    >
      <PlayerFullscreenBackground ref="background" :canvas="coverViewportCanvas" />

      <PlayerFullscreenMobile
        v-if="isMobileViewport"
        :inert="showPlayerMenu"
        :parsed-lyrics="parsedLyrics" :has-timestamp="hasTimestamp" :current-line-index="currentLineIndex" :word-lyric-authors="wordLyricAuthors"
        @click="onImmersiveActivity" @activity="onImmersiveActivity"
        @close="close" @to-song="toSong" @to-album="toAlbum" @sleep="showSleepTimer = true"
        @header-touch-start="onHeaderTouchStart" @header-touch-move="onHeaderTouchMove" @header-touch-end="onHeaderTouchEnd"
      >
        <template #cover>
          <button
            type="button"
            class="block size-full aspect-square overflow-hidden shadow-2xl cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 shrink-0"
            :class="[isRoundCover ? 'rounded-full' : 'rounded-2xl ring-1 ring-white/10', coverFrameClasses]"
            :aria-label="t('PlayerFullscreen.switch_to_full_lyrics_layout')"
            :title="t('PlayerFullscreen.switch_to_full_lyrics_layout')"
            @click="coverMenu?.onMobileCoverClick($event)"
            @contextmenu="coverMenu?.onCoverContextMenu($event)"
            @touchstart="coverMenu?.onCoverTouchStart($event)"
            @touchmove="coverMenu?.onCoverTouchMove($event)"
            @touchend="coverMenu?.onCoverTouchEnd($event)"
            @touchcancel="coverMenu?.cancelCoverPress()"
          >
            <LazyImg
              class="size-full object-cover fullscreen-cover-image"
              :class="[isRoundCover ? 'rounded-full' : 'rounded-2xl', coverArtClasses]"
              :src="coverUrl"
              :alt="t('PlayerFullscreen.cover', { p0: currentSong.songName })"
            />
          </button>
        </template>
        <template #more>
          <button
            ref="playerMenuTriggerRef"
            type="button"
            class="size-11 inline-flex items-center justify-center text-white/80 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            :class="{ 'bg-white/10': showPlayerMenu }"
            :aria-label="t('PlayerFullscreen.player_menu')"
            aria-haspopup="dialog"
            :aria-expanded="showPlayerMenu"
            :aria-controls="showPlayerMenu ? playerMenuId : undefined"
            @touchstart.stop
            @click="mobileMenu?.openPlayerMenu()"
            @keydown.down.prevent="mobileMenu?.openPlayerMenu()"
          >
            <LucideEllipsis class="size-5" />
          </button>
        </template>
      </PlayerFullscreenMobile>

      <div v-else class="relative flex-1 flex flex-col z-10 min-h-0">
        <div
          class="relative z-20 grid items-center gap-3 px-6 py-4 shrink-0 transition-opacity duration-300"
          :style="{ gridTemplateColumns: headerColumns }"
          :class="{ 'opacity-0': isImmersive && !immersiveControlsVisible }"
          @touchstart="onHeaderTouchStart"
          @touchmove.prevent="onHeaderTouchMove"
          @touchend="onHeaderTouchEnd()"
        >
          <div ref="headerStartRef" class="flex items-center gap-1 justify-self-start">
            <Tooltip
              placement="bottom"
              align="center"
              :content="t('PlayerFullscreen.exit_fullscreen_player')"
            >
              <button
                class="size-10 shrink-0 inline-flex items-center justify-center text-white/80 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
                @click="close"
              >
                <LucideChevronDown class="size-6" />
              </button>
            </Tooltip>

            <Tooltip
              placement="bottom"
              align="center"
              :content="isPageFullscreenSupported ? (isPageFullscreen ? t('PlayerFullscreen.exit_fullscreen') : t('PlayerFullscreen.enter_fullscreen')) : t('PlayerFullscreen.fullscreen_is_unavailable_in_this_browser')"
            >
              <button
                class="size-10 shrink-0 inline-flex items-center justify-center text-white/80 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
                :class="{ 'opacity-40 cursor-not-allowed': !isPageFullscreenSupported }"
                :disabled="!isPageFullscreenSupported"
                :aria-label="isPageFullscreen ? t('PlayerFullscreen.exit_fullscreen') : t('PlayerFullscreen.enter_fullscreen')"
                @click="togglePageFullscreen()"
              >
                <LucideMaximize v-if="!isPageFullscreen" class="size-5" />
                <LucideMinimize v-else class="size-5" />
              </button>
            </Tooltip>
          </div>

          <div
            v-show="!isImmersive || immersiveControlsVisible"
            class="col-start-2 min-w-0 text-center text-white/60 text-sm whitespace-nowrap truncate cursor-pointer"
            @click="toAlbum"
          >
            {{ currentSong.albumName }}
          </div>

          <div ref="headerEndRef" class="relative col-start-3 justify-self-end" @touchstart.stop>
            <PlayerFullscreenMenu
              ref="desktopMenu"
              v-model:show-cover-viewport="showCoverViewport"
              :has-translation="hasTranslation"
              @open="closeCoverMenu"
              @sleep="showSleepTimer = true"
              @dialog="openPlayerDialog"
            />
          </div>
        </div>

        <div
          class="relative z-10 flex-1 items-center px-16 gap-8 min-h-0"
          :class="showFullscreenLyrics ? 'grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] grid-rows-[minmax(0,1fr)]' : 'flex justify-center'"
        >
          <div class="min-w-0" :class="{ 'w-[40%]': !showFullscreenLyrics }">
            <div class="w-full max-w-[40vh] mx-auto">
              <div
                class="w-full aspect-square shadow-2xl"
                :class="[isRoundCover ? 'rounded-full' : 'rounded-2xl', coverFrameClasses]"
                @contextmenu="coverMenu?.onCoverContextMenu($event)"
              >
                <div
                  class="relative size-full"
                  :class="coverArtClasses"
                >
                  <LazyImg
                    class="size-full fullscreen-cover-image"
                    :class="isRoundCover ? 'rounded-full' : 'rounded-2xl'"
                    :src="coverUrl"
                    :alt="t('PlayerFullscreen.cover', { p0: currentSong.songName })"
                  />
                  <canvas
                    v-if="isLocalDev && isFullscreen && showCoverViewport && background?.showBlurredCoverFlow"
                    ref="coverViewportCanvas"
                    class="pointer-events-none absolute inset-0 size-full"
                    width="400" height="400" aria-hidden="true"
                  />
                </div>
              </div>
              <div class="mt-4 text-center">
                <div class="text-white text-xl font-bold truncate cursor-pointer" :title="currentSong.songName" @click="toSong">
                  {{ currentSong.songName }}
                </div>
                <div v-if="currentSong.songDescription" class="text-white/50 text-sm mt-1">
                  {{ currentSong.songDescription }}
                </div>
              </div>
            </div>
          </div>

          <div v-if="showFullscreenLyrics" class="h-full min-h-0 min-w-0">
            <PlayerLyrics
              :word-lyric-authors="wordLyricAuthors"
              :parsed-lyrics="parsedLyrics"
              :has-timestamp="hasTimestamp"
              :current-line-index="currentLineIndex"
              :show-translation="showTranslation"
              class="h-full"
              @seek="player.seek"
            />
          </div>
        </div>

        <div
          v-if="spectrumActive" class="absolute inset-x-0 bottom-0 z-0 pointer-events-none duration-300 ease"
          :style="{ height: `${player.spectrumSettings.height}px`, maxHeight: '30vh' }"
          :class="{ 'translate-y-[72px]': isImmersive && !immersiveControlsVisible }"
        >
          <PlayerSpectrum :active="isPlaying" />
        </div>
      </div>

      <div
        v-if="isImmersive && !immersiveControlsVisible"
        class="absolute inset-x-0 bottom-0 z-20 h-1 overflow-hidden bg-white/10 pointer-events-none"
        aria-hidden="true"
      >
        <div class="absolute inset-y-0 left-0 rounded-r-full bg-white/10 transition-[width] duration-300" :style="{ width: `${duration > 0 ? bufferedEnd / duration * 100 : 0}%` }" />
        <div class="absolute inset-y-0 left-0 rounded-r-full bg-white/80" :style="{ width: `${duration > 0 ? currentTime / duration * 100 : 0}%` }" />
      </div>

      <div v-if="isMobileViewport && spectrumActive" class="absolute inset-x-0 bottom-0 pointer-events-none" :style="{ height: `${player.spectrumSettings.height}px`, maxHeight: '30%' }">
        <PlayerSpectrum :active="isPlaying" />
      </div>

      <PlayerFullscreenMenuMobile
        v-if="isMobileViewport"
        ref="mobileMenu"
        :player-menu-id="playerMenuId"
        :trigger="playerMenuTriggerRef"
        :has-translation="hasTranslation"
        :is-page-fullscreen="isPageFullscreen"
        :is-page-fullscreen-supported="isPageFullscreenSupported"
        @open="closeCoverMenu"
        @dialog="openPlayerDialog"
        @to-song="toSong"
        @to-album="toAlbum"
        @toggle-page-fullscreen="togglePageFullscreen()"
      />
      <PlayerCoverMenu ref="coverMenu" @open="closePlayerMenu" />
    </div>
  </Transition>
  <PlayerEffects v-model="showEffects" />
  <PlayerSleepTimer v-model="showSleepTimer" />
  <AppDialog v-model="showPlayerInfo" :title="t('PlayerInfo.title')" size="md">
    <PlayerInfo />
  </AppDialog>
</template>

<style scoped>
.fullscreen-cover-vinyl {
  position: relative;
  background:
    radial-gradient(circle closest-side, transparent 96%, #08080a 97%, #303035 98.5%, #09090b 100%),
    repeating-radial-gradient(circle closest-side, transparent 0 1px, rgb(0 0 0 / 38%) 1.5px 2px, rgb(255 255 255 / 8%) 2.5px 3px),
    repeating-conic-gradient(from 12deg, #101014 0deg, #222228 22deg, #515156 42deg, #27272c 54deg, #111115 88deg, #19191d 128deg, #101014 180deg);
}

.fullscreen-cover-vinyl > .fullscreen-cover-spin {
  position: absolute;
  inset: 16%;
  width: 68%;
  height: 68%;
  border-radius: 50%;
  box-shadow: 0 0 0 2px #08080a, 0 0 0 3px #39393e, 0 0 0 6px #101012;
}

.fullscreen-cover-border {
  position: relative;
  padding: 24px;
  box-shadow: none;
}

.fullscreen-cover-border::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 2px solid rgba(255, 255, 255, 0.06);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.06);
  pointer-events: none;
}

.fullscreen-cover-image {
  display: block;
}

.fullscreen-cover-art {
  position: relative;
  z-index: 1;
}

.fullscreen-cover-spin {
  animation: fullscreen-cover-rotate 30s linear infinite;
}

.fullscreen-cover-spin-paused {
  animation-play-state: paused;
}

@keyframes fullscreen-cover-rotate {
  to { transform: rotate(360deg); }
}

.fullscreen-player-enter-active,
.fullscreen-player-leave-active {
  transition: all 0.4s ease;
}
.fullscreen-player-leave-from,
.fullscreen-player-enter-to {
  transform: translateY(v-bind('transformPosition'));
}
.fullscreen-player-enter-from,
.fullscreen-player-leave-to {
  transform: translateY(100%);
  opacity: 0;
}
@media (max-width: 767px) and (prefers-reduced-motion: reduce) {
  .fullscreen-cover-spin { animation: none; }
  .fullscreen-player-enter-active,
  .fullscreen-player-leave-active { transition: opacity 0.01ms; }
}
</style>
