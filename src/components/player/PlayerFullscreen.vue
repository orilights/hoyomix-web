<script setup lang="ts">
import { useElementSize, useFullscreen, useMediaQuery } from '@vueuse/core'
import { usePlayerCoverColors } from '@/composables/usePlayerCoverColors'
import { usePlayerLyrics } from '@/composables/usePlayerLyrics'
import { usePlayerSheetDrag } from '@/composables/usePlayerSheetDrag'
import { audioQualityOptions, fullscreenBackgroundOptions, getQualityLabel } from '@/constants'
import { t } from '@/i18n'
import { useEffectsStore } from '@/store/effects'
import { usePlayerStore } from '@/store/player'
import { isIOS } from '@/utils/client'
import { fallbackCoverColors } from '@/utils/cover'
import { getCoverUrl } from '@/utils/resources'
import { getSleepTimerLabel } from '@/utils/sleep-timer'

const router = useRouter()
const effects = useEffectsStore()
const player = usePlayerStore()
const {
  currentSong,
  isPlaying,
  currentTime,
  duration,
  bufferedEnd,
  isFullscreen,
  isImmersive,
  immersiveModeEnabled,
  immersiveControlsVisible,
  lyricData,
  lyricTranslation,
  showTranslation,
  showFullscreenLyrics,
  spectrumActive,
  enableAudioContext,
  lyricsOffset,
  fullscreenBackgroundStyle,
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
const backgroundStyleLabel = computed(() => fullscreenBackgroundOptions.find(option => option.value === fullscreenBackgroundStyle.value)?.label)
const showSleepTimer = ref(false)
const showPlayerInfo = ref(false)
const showEffects = ref(false)
const sleepTimerLabel = computed(() => getSleepTimerLabel(player.sleepTimer, player.sleepTimerNow))
const isMobileViewport = useMediaQuery('(max-width: 767px)')
const coverMenu = ref<{ x: number, y: number } | null>(null)
const coverMenuRef = ref<HTMLElement | null>(null)
const showPlayerMenu = ref(false)
const playerMenuRef = ref<HTMLElement | null>(null)
const playerMenuTriggerRef = ref<HTMLButtonElement | null>(null)
const playerMenuId = useId()
const playerMenuDrag = usePlayerSheetDrag(playerMenuRef, showPlayerMenu, isMobileViewport, closePlayerMenu)
const playerSubmenuTitles = {
  audioQuality: 'Settings.audio_quality',
  coverSettings: 'PlayerFullscreen.cover_style',
  backgroundStyle: 'Settings.fullscreen_player_background',
} as const
const playerSubmenu = ref<keyof typeof playerSubmenuTitles | null>(null)
const showPlayerSubmenu = computed(() => playerSubmenu.value !== null)
const playerSubmenuTitle = computed(() => playerSubmenu.value ? t(playerSubmenuTitles[playerSubmenu.value]) : '')
const playerSubmenuPanel = useTemplateRef<HTMLElement>('playerSubmenuPanel')
const playerSubmenuId = useId()
const playerSubmenuDrag = usePlayerSheetDrag(playerSubmenuPanel, showPlayerSubmenu, isMobileViewport, closePlayerSubmenu)
let playerSubmenuTrigger: HTMLButtonElement | null = null
const desktopSubmenu = ref<'coverSettings' | 'backgroundStyle' | null>(null)
const desktopSubmenuPanel = useTemplateRef<HTMLElement>('desktopSubmenuPanel')
const desktopSubmenuId = useId()
const desktopSubmenuTop = ref(0)
let desktopSubmenuTrigger: HTMLButtonElement | null = null
const headerStartRef = ref<HTMLElement | null>(null)
const headerEndRef = ref<HTMLElement | null>(null)
const { width: headerStartWidth } = useElementSize(headerStartRef)
const { width: headerEndWidth } = useElementSize(headerEndRef)
const headerColumns = computed(() => {
  const sideWidth = Math.max(headerStartWidth.value, headerEndWidth.value)
  return `minmax(${sideWidth}px, 1fr) minmax(0, auto) minmax(${sideWidth}px, 1fr)`
})

function closePlayerMenu(restoreFocus = isMobileViewport.value) {
  const wasOpen = showPlayerMenu.value
  showPlayerMenu.value = false
  playerSubmenu.value = null
  playerSubmenuTrigger = null
  closeDesktopSubmenu()
  if (restoreFocus && wasOpen) {
    nextTick(() => {
      if (!showPlayerMenu.value)
        playerMenuTriggerRef.value?.focus({ preventScroll: true })
    })
  }
}

async function openPlayerDialog(dialog: 'effects' | 'info') {
  closePlayerMenu(true)
  // 先将焦点还给菜单按钮，弹窗关闭时可返回原处。
  await nextTick()
  if (isFullscreen.value && currentSong.value)
    (dialog === 'effects' ? showEffects : showPlayerInfo).value = true
}

async function openPlayerMenu() {
  closeCoverMenu()
  showPlayerMenu.value = true
  await nextTick()
  if (showPlayerMenu.value)
    playerMenuRef.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
}

function togglePlayerMenu() {
  if (showPlayerMenu.value)
    closePlayerMenu(false)
  else
    openPlayerMenu()
}

async function openPlayerSubmenu(submenu: keyof typeof playerSubmenuTitles, event: MouseEvent) {
  playerSubmenuTrigger = event.currentTarget as HTMLButtonElement
  playerSubmenu.value = submenu
  await nextTick()
  if (playerSubmenu.value === submenu) {
    const panel = playerSubmenuPanel.value
    const selection = panel?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]:not(:disabled)')
    const target = selection ?? panel?.querySelector('button')
    target?.focus({ preventScroll: true })
  }
}

async function closePlayerSubmenu() {
  const trigger = playerSubmenuTrigger
  playerSubmenuTrigger = null
  playerSubmenu.value = null
  await nextTick()
  if (showPlayerMenu.value && !showPlayerSubmenu.value)
    trigger?.focus({ preventScroll: true })
}

async function openDesktopSubmenu(submenu: NonNullable<typeof desktopSubmenu.value>, event: MouseEvent | PointerEvent | KeyboardEvent) {
  if (event.type === 'pointerenter' && (event as PointerEvent).pointerType !== 'mouse')
    return

  const trigger = event.currentTarget as HTMLButtonElement
  const menu = playerMenuRef.value
  if (!menu)
    return

  if (desktopSubmenu.value !== submenu && desktopSubmenuPanel.value?.contains(document.activeElement))
    trigger.focus({ preventScroll: true })
  desktopSubmenuTop.value = Math.max(0, trigger.getBoundingClientRect().top - menu.getBoundingClientRect().top)
  desktopSubmenu.value = submenu
  desktopSubmenuTrigger = trigger

  if (event.type !== 'pointerenter') {
    await nextTick()
    if (desktopSubmenu.value === submenu)
      desktopSubmenuPanel.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
  }
}

function closeDesktopSubmenu(restoreFocus = false) {
  if (restoreFocus)
    desktopSubmenuTrigger?.focus({ preventScroll: true })
  desktopSubmenu.value = null
  desktopSubmenuTrigger = null
}

function onDesktopMenuPointerOver(event: PointerEvent) {
  if (!desktopSubmenu.value || event.pointerType !== 'mouse' || !(event.target instanceof Element))
    return

  if (event.target.closest('button:not([aria-haspopup="menu"])'))
    closeDesktopSubmenu(desktopSubmenuPanel.value?.contains(document.activeElement))
}

function onDesktopMenuPointerLeave(event: PointerEvent) {
  if (event.pointerType === 'mouse' && !desktopSubmenuPanel.value?.contains(document.activeElement))
    closeDesktopSubmenu()
}

function onPlayerMenuTab(event: KeyboardEvent) {
  const panel = event.currentTarget as HTMLElement
  const items = panel.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')
  if (!items.length)
    return
  const first = items[0]
  const last = items[items.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  }
  else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
let coverPressTimer: ReturnType<typeof setTimeout> | null = null
let coverPressStart: { x: number, y: number } | null = null
let suppressCoverClick = false

function closeCoverMenu() {
  coverMenu.value = null
}

function openCoverMenu(x: number, y: number) {
  closePlayerMenu(false)
  coverMenu.value = { x, y }
  nextTick(() => {
    const menu = coverMenuRef.value
    if (!menu || !coverMenu.value)
      return
    const margin = 8
    coverMenu.value = {
      x: Math.max(margin, Math.min(x, window.innerWidth - menu.offsetWidth - margin)),
      y: Math.max(margin, Math.min(y, window.innerHeight - menu.offsetHeight - margin)),
    }
    menu.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  })
}

function cancelCoverPress() {
  if (coverPressTimer)
    clearTimeout(coverPressTimer)
  coverPressTimer = null
  coverPressStart = null
}

function onCoverTouchStart(event: TouchEvent) {
  cancelCoverPress()
  if (event.touches.length !== 1)
    return
  const { clientX, clientY } = event.touches[0]
  coverPressStart = { x: clientX, y: clientY }
  coverPressTimer = setTimeout(() => {
    suppressCoverClick = true
    openCoverMenu(clientX, clientY)
    coverPressTimer = null
  }, 550)
}

function onCoverTouchMove(event: TouchEvent) {
  const touch = event.touches[0]
  if (!touch || !coverPressStart || Math.hypot(touch.clientX - coverPressStart.x, touch.clientY - coverPressStart.y) > 10)
    cancelCoverPress()
}

function onCoverTouchEnd(event: TouchEvent) {
  cancelCoverPress()
  if (suppressCoverClick) {
    event.preventDefault()
    setTimeout(() => {
      suppressCoverClick = false
    }, 0)
  }
}

function onCoverContextMenu(event: MouseEvent) {
  event.preventDefault()
  const wasTouchPress = coverPressStart !== null
  cancelCoverPress()
  if (wasTouchPress)
    suppressCoverClick = true
  openCoverMenu(event.clientX, event.clientY)
}

function onMobileCoverClick(event: MouseEvent) {
  if (suppressCoverClick) {
    event.preventDefault()
    suppressCoverClick = false
    return
  }
  player.setMobileFullscreenLayout('lyrics')
}

function onDocumentPointerDown(event: PointerEvent) {
  if (coverMenu.value && !coverMenuRef.value?.contains(event.target as Node))
    closeCoverMenu()
  if (!isMobileViewport.value && showPlayerMenu.value && !playerMenuRef.value?.contains(event.target as Node) && !desktopSubmenuPanel.value?.contains(event.target as Node) && !playerMenuTriggerRef.value?.contains(event.target as Node))
    closePlayerMenu()
}

function onDocumentKeyDown(event: KeyboardEvent) {
  const activeDesktopSubmenu = desktopSubmenuPanel.value?.contains(document.activeElement) ? desktopSubmenuPanel.value : null
  const menu = !isMobileViewport.value && showPlayerMenu.value ? activeDesktopSubmenu ?? playerMenuRef.value : coverMenu.value ? coverMenuRef.value : null
  if (!menu)
    return
  if (activeDesktopSubmenu && (event.key === 'Escape' || event.key === 'ArrowRight')) {
    event.preventDefault()
    event.stopPropagation()
    closeDesktopSubmenu(true)
  }
  else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeCoverMenu()
    closePlayerMenu(true)
  }
  else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault()
    const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[nextIndex]?.focus()
  }
  else if (event.key === 'Tab') {
    closeCoverMenu()
    closePlayerMenu(true)
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onDocumentKeyDown)
})

watch(isFullscreen, (value) => {
  if (!value) {
    closeCoverMenu()
    closePlayerMenu(false)
    showSleepTimer.value = false
    showPlayerInfo.value = false
    showEffects.value = false
  }
})
watch(isMobileViewport, () => {
  cancelCoverPress()
  closeCoverMenu()
  closePlayerMenu(false)
})
watch(currentSong, (song) => {
  if (!song) {
    closePlayerMenu(false)
    showSleepTimer.value = false
    showPlayerInfo.value = false
    showEffects.value = false
  }
})

const coverUrl = computed(() => {
  if (!currentSong.value)
    return ''
  return getCoverUrl(currentSong.value.albumPlatforms, '800px', currentSong.value.albumCoverUrl)
})
const menuCoverUrl = computed(() => {
  const song = currentSong.value
  return song ? getCoverUrl(song.albumPlatforms, '128px', song.albumCoverUrl) : ''
})

const { coverUrl: backgroundCoverUrl, gradient: coverGradient } = usePlayerCoverColors()
const blurredCoverUrl = ref('')
const blurredCoverAngle = ref('0deg')
watch([isFullscreen, fullscreenBackgroundStyle, backgroundCoverUrl], async ([fullscreen, style, url], _, onCleanup) => {
  blurredCoverUrl.value = ''
  if (!fullscreen || style !== 'blurred-cover' || !url)
    return

  let cancelled = false
  onCleanup(() => {
    cancelled = true
  })
  const image = new Image()
  image.src = url
  try {
    await image.decode()
    if (!cancelled && url === backgroundCoverUrl.value) {
      blurredCoverAngle.value = `${Math.random() * 48 - 24}deg`
      blurredCoverUrl.value = url
    }
  }
  catch {
    // 封面加载失败时继续使用底层渐变。
  }
}, { immediate: true })

const showBlurredCoverFlow = computed(() => fullscreenBackgroundStyle.value === 'blurred-cover'
  && !!blurredCoverUrl.value && blurredCoverUrl.value === backgroundCoverUrl.value)
const isLocalDev = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
const showCoverViewport = ref(false)
const blurredCoverImage = ref<HTMLImageElement | null>(null)
const coverViewportCanvas = ref<HTMLCanvasElement | null>(null)

watchPostEffect((onCleanup) => {
  if (!isLocalDev)
    return

  const image = blurredCoverImage.value
  const canvas = coverViewportCanvas.value
  const rotor = image?.parentElement
  const background = rotor?.parentElement
  const ctx = canvas?.getContext('2d')
  if (!image || !canvas || !rotor || !background || !ctx)
    return

  const drawViewport = () => {
    const style = getComputedStyle(image)
    const width = Number.parseFloat(style.width)
    const height = Number.parseFloat(style.height)
    const rotation = new DOMMatrixReadOnly(getComputedStyle(rotor).transform)
    const drift = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform)
    const inverse = rotation.multiply(drift).inverse()
    const bounds = background.getBoundingClientRect()
    const left = Math.max(bounds.left, 0)
    const right = Math.min(bounds.right, window.innerWidth)
    const top = Math.max(bounds.top, 0)
    const bottom = Math.min(bounds.bottom, window.innerHeight)

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!width || !height || right <= left || bottom <= top)
      return

    // 将视口四角逆变换到背景图坐标，保留旋转后的真实取景形状。
    const originX = bounds.left + (bounds.width + width) / 2
    const originY = bounds.top + (bounds.height + height) / 2
    ctx.beginPath()
    for (const [x, y] of [[left, top], [right, top], [right, bottom], [left, bottom]]) {
      const point = inverse.transformPoint(new DOMPoint(x - originX, y - originY))
      ctx.lineTo((0.5 + point.x / width) * canvas.width, (0.5 + point.y / height) * canvas.height)
    }
    ctx.closePath()
    ctx.lineWidth = 5
    ctx.strokeStyle = '#111827'
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#facc15'
    ctx.stroke()
  }

  let frame = 0
  function update() {
    drawViewport()
    frame = requestAnimationFrame(update)
  }
  update()
  onCleanup(() => cancelAnimationFrame(frame))
})

const bg1 = ref(fallbackCoverColors.gradient)
const bg2 = ref(fallbackCoverColors.gradient)
const showBackground = ref(1)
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

let immersiveTimer: ReturnType<typeof setTimeout> | null = null
const IMMERSIVE_HIDE_DELAY = 3000
function showImmersiveControls() {
  player.setImmersiveControlsVisible(true)
  if (immersiveTimer)
    clearTimeout(immersiveTimer)
  immersiveTimer = null
  if (showPlayerMenu.value || coverMenu.value || showSleepTimer.value || showPlayerInfo.value || showEffects.value || (isMobileViewport.value && player.showPlaylist))
    return
  immersiveTimer = setTimeout(() => {
    player.setImmersiveControlsVisible(false)
  }, IMMERSIVE_HIDE_DELAY)
}

function onImmersiveActivity() {
  if (!isImmersive.value)
    return
  showImmersiveControls()
}

function onImmersiveMovement() {
  // 展开的歌词区由点击或实际滚动唤醒，轻触开始时保留原布局。
  if (isMobileViewport.value && player.mobileFullscreenLayout === 'lyrics' && !immersiveControlsVisible.value)
    return
  onImmersiveActivity()
}

watch([isImmersive, showPlayerMenu, coverMenu, showSleepTimer, showPlayerInfo, showEffects, () => isMobileViewport.value && player.showPlaylist], ([immersive]) => {
  if (immersive) {
    showImmersiveControls()
  }
  else {
    if (immersiveTimer)
      clearTimeout(immersiveTimer)
    immersiveTimer = null
    player.setImmersiveControlsVisible(true)
  }
})

onUnmounted(() => {
  cancelCoverPress()
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onDocumentKeyDown)
  if (immersiveTimer)
    clearTimeout(immersiveTimer)
})

watch(coverGradient, (gradient) => {
  if (showBackground.value !== 1) {
    bg1.value = gradient
    showBackground.value = 1
  }
  else {
    bg2.value = gradient
    showBackground.value = 2
  }
}, { immediate: true })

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
    setTimeout(() => {
      transformPosition.value = ''
    }, 400)
  }
  else if (dragOffset.value > 0) {
    snapBack.value = true
    dragOffset.value = 0
    setTimeout(() => {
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
      <div class="pointer-events-none absolute inset-0 overflow-hidden bg-gray-900" aria-hidden="true">
        <div
          class="background-gradient absolute inset-0 transition-opacity duration-700"
          :style="{ background: bg1 }"
          :class="showBackground === 1 ? 'opacity-100' : 'opacity-0'"
        />
        <div
          class="background-gradient absolute inset-0 transition-opacity duration-700"
          :style="{ background: bg2 }"
          :class="showBackground === 2 ? 'opacity-100' : 'opacity-0'"
        />
        <Transition v-if="isFullscreen" name="background-flow">
          <div v-if="showBlurredCoverFlow" :key="blurredCoverUrl" class="absolute inset-0">
            <div class="background-cover-rotor" :style="{ '--cover-start-angle': blurredCoverAngle }">
              <img ref="blurredCoverImage" :src="blurredCoverUrl" class="background-flow-cover" alt="">
            </div>
          </div>
        </Transition>
      </div>
      <div class="background-mask absolute inset-0" />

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
            @click="onMobileCoverClick"
            @contextmenu="onCoverContextMenu"
            @touchstart="onCoverTouchStart"
            @touchmove="onCoverTouchMove"
            @touchend="onCoverTouchEnd"
            @touchcancel="cancelCoverPress"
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
            @click="openPlayerMenu"
            @keydown.down.prevent="openPlayerMenu"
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
            <button
              ref="playerMenuTriggerRef"
              type="button"
              class="size-10 inline-flex items-center justify-center text-white/80 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              :class="{ 'bg-white/10': showPlayerMenu }"
              :aria-label="t('PlayerFullscreen.player_menu')"
              aria-haspopup="menu"
              :aria-expanded="showPlayerMenu"
              :aria-controls="showPlayerMenu ? playerMenuId : undefined"
              @click="togglePlayerMenu"
              @keydown.down.prevent="!showPlayerMenu && togglePlayerMenu()"
            >
              <LucideEllipsis class="size-5" />
            </button>
            <Transition name="player-menu">
              <div
                v-if="showPlayerMenu"
                class="absolute right-0 top-full mt-2 origin-top-right"
                @pointerleave="onDesktopMenuPointerLeave"
              >
                <div
                  :id="playerMenuId"
                  ref="playerMenuRef"
                  role="menu"
                  :aria-label="t('PlayerFullscreen.player_settings')"
                  class="player-popup-menu desktop-player-menu overflow-y-auto"
                  @pointerover="onDesktopMenuPointerOver"
                  @click="closePlayerMenu()"
                >
                  <button type="button" role="menuitem" class="player-menu-item" @click="showSleepTimer = true">
                    <LucideTimer class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('sleep_timer.sleep_timer') }}</span>
                    <span v-if="player.sleepTimer.status !== 'off'" class="text-xs text-blue-400">{{ sleepTimerLabel }}</span>
                  </button>
                  <div class="my-1 border-t border-white/15" />
                  <button
                    type="button" role="menuitem" class="player-menu-item"
                    aria-haspopup="menu"
                    :aria-controls="desktopSubmenu === 'coverSettings' ? `${desktopSubmenuId}-coverSettings` : undefined"
                    :aria-expanded="desktopSubmenu === 'coverSettings'"
                    @pointerenter="openDesktopSubmenu('coverSettings', $event)"
                    @click.stop="openDesktopSubmenu('coverSettings', $event)"
                    @keydown.left.prevent="openDesktopSubmenu('coverSettings', $event)"
                  >
                    <LucideImage class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('PlayerFullscreen.cover_style') }}</span>
                    <LucideChevronRight class="size-4 shrink-0 text-white/60" />
                  </button>
                  <button
                    type="button" role="menuitem" class="player-menu-item"
                    aria-haspopup="menu"
                    :aria-controls="desktopSubmenu === 'backgroundStyle' ? `${desktopSubmenuId}-backgroundStyle` : undefined"
                    :aria-expanded="desktopSubmenu === 'backgroundStyle'"
                    @pointerenter="openDesktopSubmenu('backgroundStyle', $event)"
                    @click.stop="openDesktopSubmenu('backgroundStyle', $event)"
                    @keydown.left.prevent="openDesktopSubmenu('backgroundStyle', $event)"
                  >
                    <LucidePalette class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('Settings.fullscreen_player_background') }}</span>
                    <LucideChevronRight class="size-4 shrink-0 text-white/60" />
                  </button>
                  <div class="my-1 border-t border-white/15" />
                  <button
                    type="button" role="menuitemcheckbox" class="player-menu-item"
                    :aria-checked="immersiveModeEnabled"
                    @click="player.setImmersiveModeEnabled(!immersiveModeEnabled)"
                  >
                    <LucideFocus class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('Settings.immersive_mode') }}</span>
                    <LucideCheck v-if="immersiveModeEnabled" class="size-4 text-blue-400" />
                  </button>
                  <button
                    type="button" role="menuitemcheckbox" class="player-menu-item"
                    :aria-checked="showFullscreenLyrics"
                    @click="player.toggleFullscreenLyrics()"
                  >
                    <LucideScrollText class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('PlayerFullscreen.show_lyrics') }}</span>
                    <LucideCheck v-if="showFullscreenLyrics" class="size-4 text-blue-400" />
                  </button>
                  <button
                    type="button" role="menuitemcheckbox" class="player-menu-item"
                    :aria-checked="showTranslation" :disabled="!hasTranslation"
                    :title="!hasTranslation ? t('PlayerFullscreen.no_translated_lyrics_for_this_song') : undefined"
                    @click="player.toggleTranslation()"
                  >
                    <LucideLanguages class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('PlayerFullscreen.translated_lyrics') }}</span>
                    <LucideCheck v-if="showTranslation" class="size-4" :class="hasTranslation ? 'text-blue-400' : 'text-white/40'" />
                  </button>
                  <button
                    type="button" role="menuitemcheckbox" class="player-menu-item"
                    :aria-checked="spectrumActive" :disabled="!enableAudioContext"
                    :title="!enableAudioContext ? t('PlayerFullscreen.enable_audio_visualization_in_settings_first') : undefined"
                    @click="player.toggleSpectrum()"
                  >
                    <LucideAudioLines class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('PlayerFullscreen.spectrum_visualization') }}</span>
                    <LucideCheck v-if="spectrumActive" class="size-4 text-blue-400" />
                  </button>
                  <div class="my-1 border-t border-white/15" />
                  <button type="button" role="menuitem" class="player-menu-item" aria-haspopup="dialog" @click="openPlayerDialog('effects')">
                    <LucideSlidersHorizontal class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('Effects.title') }}</span>
                    <LucideCheck v-if="enableAudioContext && effects.enabled" class="size-4 text-blue-400" />
                  </button>
                  <button type="button" role="menuitem" class="player-menu-item" aria-haspopup="dialog" @click="openPlayerDialog('info')">
                    <LucideInfo class="size-4 shrink-0" />
                    <span class="flex-1">{{ t('PlayerInfo.title') }}</span>
                  </button>
                </div>
                <Transition name="desktop-submenu" @before-leave="el => el.setAttribute('inert', '')">
                  <div
                    v-if="desktopSubmenu"
                    :id="`${desktopSubmenuId}-${desktopSubmenu}`"
                    :key="desktopSubmenu"
                    ref="desktopSubmenuPanel"
                    role="menu"
                    :aria-label="t(playerSubmenuTitles[desktopSubmenu])"
                    class="player-popup-menu desktop-player-menu desktop-player-submenu absolute right-full overflow-y-auto"
                    :style="{ '--submenu-anchor-top': `${desktopSubmenuTop}px` }"
                  >
                    <PlayerCoverOptions v-if="desktopSubmenu === 'coverSettings'" menu />
                    <template v-else>
                      <button
                        v-for="option in fullscreenBackgroundOptions" :key="option.value"
                        type="button" role="menuitemradio" class="player-menu-item"
                        :aria-checked="fullscreenBackgroundStyle === option.value"
                        @click="fullscreenBackgroundStyle = option.value"
                      >
                        <span class="flex-1">{{ option.label }}</span>
                        <LucideCheck v-if="fullscreenBackgroundStyle === option.value" class="size-4 shrink-0 text-blue-400" />
                      </button>
                      <button
                        v-if="isLocalDev && fullscreenBackgroundStyle === 'blurred-cover'"
                        type="button" role="menuitemcheckbox" class="player-menu-item"
                        :aria-checked="showCoverViewport"
                        @click="showCoverViewport = !showCoverViewport"
                      >
                        <span class="flex-1">{{ t('PlayerFullscreen.background_animation_debug') }}</span>
                        <LucideCheck v-if="showCoverViewport" class="size-4 shrink-0 text-blue-400" />
                      </button>
                    </template>
                  </div>
                </Transition>
              </div>
            </Transition>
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
                @contextmenu="onCoverContextMenu"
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
                    v-if="isLocalDev && isFullscreen && showCoverViewport && showBlurredCoverFlow"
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

      <Transition name="player-panel">
        <div
          v-if="isMobileViewport && showPlayerMenu"
          class="player-sheet player-settings-sheet absolute inset-0 z-30 flex text-white"
          @click.self="closePlayerMenu()"
        >
          <div
            :id="playerMenuId"
            ref="playerMenuRef"
            role="dialog"
            :aria-modal="!showPlayerSubmenu"
            :aria-label="t('PlayerFullscreen.player_menu')"
            :inert="showPlayerSubmenu"
            class="player-sheet-panel flex min-h-0 flex-col border-t border-white/10 shadow-2xl"
            @keydown.esc.stop.prevent="closePlayerMenu()"
            @keydown.tab="onPlayerMenuTab"
          >
            <div class="player-sheet-header flex shrink-0 items-center gap-3 border-b border-white/10 p-4" v-on="playerMenuDrag">
              <button
                type="button"
                class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left hover:bg-white/5 active:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                @click="toSong"
              >
                <LazyImg class="size-14 rounded-lg" :src="menuCoverUrl" alt="" />
                <span class="min-w-0 flex-1">
                  <span class="line-clamp-2 text-base font-semibold" :title="currentSong.songName">
                    {{ currentSong.songName }}
                  </span>
                  <span v-if="currentSong.songDescription" class="line-clamp-2 mt-1 text-sm text-white/60">
                    {{ currentSong.songDescription }}
                  </span>
                </span>
              </button>
              <AppButton icon-only size="sm" variant="dark" :aria-label="t('AppDialog.close_dialog')" @click="closePlayerMenu()">
                <LucideX class="size-5" />
              </AppButton>
            </div>
            <div class="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
              <button type="button" class="player-menu-item" @click="closePlayerMenu(false); toAlbum()">
                <LucideDisc class="size-5 shrink-0" />
                <span class="flex-1 min-w-0">
                  <span class="block text-xs text-white/60">{{ t('Music.album') }}</span>
                  <span class="block truncate">{{ currentSong.albumName }}</span>
                </span>
                <LucideChevronRight class="size-4 shrink-0 text-white/60" />
              </button>
              <div class="my-1 border-t border-white/15" />
              <div v-if="!isIOS()" class="flex items-center gap-3 px-3 py-3">
                <LucideVolume2 class="size-4 shrink-0" aria-hidden="true" />
                <input type="range" min="0" max="1" step="0.01" :value="player.volume" :aria-label="t('PlayerFullscreen.volume')" class="min-w-0 w-full accent-white" @input="player.setVolume(Number(($event.target as HTMLInputElement).value))">
              </div>
              <button
                type="button"
                class="player-menu-item"
                aria-haspopup="dialog"
                :aria-controls="playerSubmenu === 'audioQuality' ? playerSubmenuId : undefined"
                :aria-expanded="playerSubmenu === 'audioQuality'"
                @click="openPlayerSubmenu('audioQuality', $event)"
              >
                <LucideSlidersHorizontal class="size-4 shrink-0" />
                <span class="flex-1">{{ t('Settings.audio_quality') }}</span>
                <span class="text-white/60">{{ getQualityLabel(player.quality) }}</span>
                <LucideChevronRight class="size-4 shrink-0 text-white/60" />
              </button>
              <button
                type="button"
                class="player-menu-item"
                aria-haspopup="dialog"
                :aria-controls="playerSubmenu === 'coverSettings' ? playerSubmenuId : undefined"
                :aria-expanded="playerSubmenu === 'coverSettings'"
                @click="openPlayerSubmenu('coverSettings', $event)"
              >
                <LucideImage class="size-4 shrink-0" />
                <span class="flex-1">{{ t('PlayerFullscreen.cover_style') }}</span>
                <LucideChevronRight class="size-4 shrink-0 text-white/60" />
              </button>
              <button
                type="button"
                class="player-menu-item"
                aria-haspopup="dialog"
                :aria-controls="playerSubmenu === 'backgroundStyle' ? playerSubmenuId : undefined"
                :aria-expanded="playerSubmenu === 'backgroundStyle'"
                @click="openPlayerSubmenu('backgroundStyle', $event)"
              >
                <LucidePalette class="size-4 shrink-0" />
                <span class="flex-1">{{ t('Settings.fullscreen_player_background') }}</span>
                <span class="text-right text-white/60">{{ backgroundStyleLabel }}</span>
                <LucideChevronRight class="size-4 shrink-0 text-white/60" />
              </button>
              <button type="button" class="player-menu-item" :disabled="!isPageFullscreenSupported" @click="togglePageFullscreen(); closePlayerMenu()">
                <LucideMaximize class="size-4 shrink-0" />{{ isPageFullscreen ? t('PlayerFullscreen.exit_fullscreen') : t('PlayerFullscreen.enter_fullscreen') }}
              </button>
              <div class="my-1 border-t border-white/15" />
              <button
                type="button" class="player-menu-item"
                :aria-pressed="immersiveModeEnabled"
                @click="player.setImmersiveModeEnabled(!immersiveModeEnabled); closePlayerMenu()"
              >
                <LucideFocus class="size-4 shrink-0" />
                <span class="flex-1">{{ t('Settings.immersive_mode') }}</span>
                <LucideCheck v-if="immersiveModeEnabled" class="size-4 text-blue-400" />
              </button>
              <button
                type="button" class="player-menu-item"
                :aria-pressed="showTranslation" :disabled="!hasTranslation"
                :title="!hasTranslation ? t('PlayerFullscreen.no_translated_lyrics_for_this_song') : undefined"
                @click="player.toggleTranslation(); closePlayerMenu()"
              >
                <LucideLanguages class="size-4 shrink-0" />
                <span class="flex-1">{{ t('PlayerFullscreen.translated_lyrics') }}</span>
                <LucideCheck v-if="showTranslation" class="size-4" :class="hasTranslation ? 'text-blue-400' : 'text-white/40'" />
              </button>
              <button
                type="button" class="player-menu-item"
                :aria-pressed="spectrumActive" :disabled="!enableAudioContext"
                :title="!enableAudioContext ? t('PlayerFullscreen.enable_audio_visualization_in_settings_first') : undefined"
                @click="player.toggleSpectrum(); closePlayerMenu()"
              >
                <LucideAudioLines class="size-4 shrink-0" />
                <span class="flex-1">{{ t('PlayerFullscreen.spectrum_visualization') }}</span>
                <LucideCheck v-if="spectrumActive" class="size-4 text-blue-400" />
              </button>
              <div class="my-1 border-t border-white/15" />
              <button type="button" class="player-menu-item" aria-haspopup="dialog" @click="openPlayerDialog('effects')">
                <LucideSlidersHorizontal class="size-4 shrink-0" />
                <span class="flex-1">{{ t('Effects.title') }}</span>
                <LucideCheck v-if="enableAudioContext && effects.enabled" class="size-4 text-blue-400" />
              </button>
              <button type="button" class="player-menu-item" aria-haspopup="dialog" @click="openPlayerDialog('info')">
                <LucideInfo class="size-4 shrink-0" />
                <span class="flex-1">{{ t('PlayerInfo.title') }}</span>
              </button>
            </div>
          </div>
          <Transition name="player-panel">
            <div v-if="showPlayerSubmenu" class="player-sheet player-submenu-sheet absolute inset-0 flex" @click.self="closePlayerSubmenu">
              <div
                :id="playerSubmenuId"
                ref="playerSubmenuPanel"
                role="dialog"
                aria-modal="true"
                :aria-label="playerSubmenuTitle"
                class="player-sheet-panel flex min-h-0 flex-col border-t border-white/10 shadow-2xl"
                @keydown.esc.stop.prevent="closePlayerSubmenu"
                @keydown.tab="onPlayerMenuTab"
              >
                <div class="player-sheet-header flex shrink-0 items-center gap-2 border-b border-white/10 px-3 py-2" v-on="playerSubmenuDrag">
                  <AppButton icon-only size="sm" variant="dark" :aria-label="t('Header.go_back')" @click="closePlayerSubmenu">
                    <LucideChevronLeft class="size-5" />
                  </AppButton>
                  <h2 class="font-semibold">
                    {{ playerSubmenuTitle }}
                  </h2>
                </div>
                <div v-if="playerSubmenu === 'audioQuality'" class="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
                  <button
                    v-for="option in audioQualityOptions" :key="option.value"
                    type="button" class="player-menu-item"
                    :aria-pressed="player.quality === option.value"
                    :disabled="!player.availableQualities.has(option.value)"
                    @click="player.switchQuality(option.value); closePlayerSubmenu()"
                  >
                    <span class="flex-1">{{ option.label }}</span>
                    <LucideCheck v-if="player.quality === option.value" class="size-4 text-blue-400" />
                  </button>
                </div>
                <div v-else-if="playerSubmenu === 'backgroundStyle'" class="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
                  <button
                    v-for="option in fullscreenBackgroundOptions" :key="option.value"
                    type="button" class="player-menu-item"
                    :aria-pressed="fullscreenBackgroundStyle === option.value"
                    @click="fullscreenBackgroundStyle = option.value"
                  >
                    <span class="flex-1">{{ option.label }}</span>
                    <LucideCheck v-if="fullscreenBackgroundStyle === option.value" class="size-4 shrink-0 text-blue-400" />
                  </button>
                </div>
                <div v-else class="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
                  <PlayerCoverOptions />
                </div>
              </div>
            </div>
          </Transition>
        </div>
      </Transition>

      <Transition name="player-menu">
        <div
          v-if="coverMenu"
          ref="coverMenuRef"
          role="menu"
          :aria-label="t('PlayerFullscreen.cover_style')"
          class="player-popup-menu fixed z-30 origin-top-left max-h-[calc(100dvh-16px)] overflow-y-auto"
          :style="{ left: `${coverMenu.x}px`, top: `${coverMenu.y}px` }"
          @contextmenu.prevent
        >
          <PlayerCoverOptions menu @select="closeCoverMenu" />
        </div>
      </Transition>
    </div>
  </Transition>
  <PlayerEffects v-model="showEffects" />
  <PlayerSleepTimer v-model="showSleepTimer" />
  <AppDialog v-model="showPlayerInfo" :title="t('PlayerInfo.title')" size="md">
    <PlayerInfo />
  </AppDialog>
</template>

<style scoped>
.player-popup-menu {
  width: 216px;
  max-width: calc(100vw - 16px);
  padding: 6px;
  color: white;
  box-shadow: 0 20px 25px -5px rgb(0 0 0 / 10%), 0 8px 10px -6px rgb(0 0 0 / 10%);
}

.desktop-player-menu {
  max-height: calc(100dvh - 96px);
}

.desktop-player-submenu {
  --submenu-top: min(var(--submenu-anchor-top), max(0px, 100dvh - 240px));
  top: var(--submenu-top);
  max-height: calc(100dvh - 96px - var(--submenu-top));
}

:deep(.player-menu-item) {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

:deep(.player-menu-item):hover,
:deep(.player-menu-item):focus-visible {
  background: rgb(255 255 255 / 10%);
  outline: none;
}

:deep(.player-menu-item):disabled {
  color: rgb(255 255 255 / 40%);
  background: transparent;
  cursor: not-allowed;
}

.player-menu-enter-active {
  transition: opacity 180ms ease, transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.player-menu-leave-active {
  transition: opacity 120ms ease, transform 120ms ease;
  pointer-events: none;
}

.player-menu-enter-from,
.player-menu-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.96);
}

.desktop-submenu-enter-active {
  transition: opacity 180ms ease, transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.desktop-submenu-leave-active {
  transition: opacity 120ms ease, transform 120ms ease;
  pointer-events: none;
}

.desktop-submenu-enter-from,
.desktop-submenu-leave-to {
  opacity: 0;
  transform: translateX(6px);
}

@media (prefers-reduced-motion: reduce) {
  .player-menu-enter-active,
  .player-menu-leave-active {
    transition: opacity 0.01ms;
  }

  .desktop-submenu-enter-active,
  .desktop-submenu-leave-active {
    transition: none;
    transform: none;
  }
}

.background-mask {
  background: rgba(0, 0, 0, 0.25);
}

.background-flow-enter-active,
.background-flow-leave-active {
  transition: opacity 700ms ease;
}

.background-flow-enter-from,
.background-flow-leave-to {
  opacity: 0;
}

.background-cover-rotor {
  --cover-size: calc(180vmax + 140vmin);
  --cover-cycle: 60s;
  position: absolute;
  /* 取景中心偏向封面任一区域时，仍给旋转和模糊留出边缘。 */
  top: 50%;
  left: 50%;
  width: var(--cover-size);
  height: var(--cover-size);
  transform: translate(-50%, -50%) rotate(var(--cover-start-angle));
  animation: background-cover-spin var(--cover-cycle) linear infinite;
}

.background-flow-cover {
  display: block;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: cover;
  filter: blur(clamp(64px, 12vmax, 240px)) brightness(0.8);
  opacity: 0.85;
  animation: background-cover-drift var(--cover-cycle) ease-in-out infinite;
}

@keyframes background-cover-spin {
  from { transform: translate(-50%, -50%) rotate(var(--cover-start-angle)); }
  to { transform: translate(-50%, -50%) rotate(calc(var(--cover-start-angle) + 360deg)); }
}

@keyframes background-cover-drift {
  0%, 100% { transform: translate(20%, 18%); }
  25% { transform: translate(-20%, 18%); }
  50% { transform: translate(-20%, -18%); }
  75% { transform: translate(20%, -18%); }
}

@media (prefers-reduced-motion: reduce) {
  .background-cover-rotor,
  .background-flow-cover {
    animation: none;
  }

  .background-gradient,
  .background-flow-enter-active,
  .background-flow-leave-active {
    transition: none;
  }
}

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
.player-settings-sheet.player-panel-leave-active,
.player-submenu-sheet.player-panel-leave-active {
  pointer-events: none;
}

@media (max-width: 767px) {
  .player-settings-sheet > .player-submenu-sheet > .player-sheet-panel {
    height: auto;
  }

  :deep(.player-menu-item) { min-height: 44px; }
}

@media (max-width: 767px) and (prefers-reduced-motion: reduce) {
  .fullscreen-cover-spin { animation: none; }
  .fullscreen-player-enter-active,
  .fullscreen-player-leave-active { transition: opacity 0.01ms; }
}
</style>

<style scoped src="./player-panels.css"></style>
