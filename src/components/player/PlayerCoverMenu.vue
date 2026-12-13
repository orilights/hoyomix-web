<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { usePlayerPopupKeyboard } from '@/composables/usePlayerPopupKeyboard'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'

const emit = defineEmits<{ open: [] }>()
const player = usePlayerStore()
const coverMenu = ref<{ x: number, y: number } | null>(null)
const coverMenuRef = ref<HTMLElement | null>(null)
let coverPressTimer: ReturnType<typeof setTimeout> | null = null
let coverPressStart: { x: number, y: number } | null = null
let suppressCoverClick = false

function closeCoverMenu() {
  coverMenu.value = null
}

function openCoverMenu(x: number, y: number) {
  emit('open')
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

useEventListener(document, 'pointerdown', (event) => {
  if (coverMenu.value && !coverMenuRef.value?.contains(event.target as Node))
    closeCoverMenu()
})
usePlayerPopupKeyboard(coverMenuRef, closeCoverMenu)
onUnmounted(cancelCoverPress)

defineExpose({
  visible: computed(() => !!coverMenu.value),
  closeCoverMenu,
  cancelCoverPress,
  onCoverContextMenu,
  onMobileCoverClick,
  onCoverTouchStart,
  onCoverTouchMove,
  onCoverTouchEnd,
})
</script>

<template>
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
</template>

<style scoped src="./player-menu.css"></style>

<style scoped src="./player-panels.css"></style>
