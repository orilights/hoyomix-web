import { useHead } from '@unhead/vue'
import { usePlayerStore } from '@/store/player'

export function usePlayerImmersive(isMobileViewport: Ref<boolean>, panelOpen: Ref<boolean>) {
  const player = usePlayerStore()
  const { isImmersive, immersiveControlsVisible } = storeToRefs(player)

  useHead(() => {
    const songName = player.isFullscreen && isImmersive.value ? player.currentSong?.songName : undefined
    return songName ? { titleTemplate: () => songName } : {}
  })

  const paused = computed(() => panelOpen.value || (isMobileViewport.value && player.showPlaylist))
  let immersiveTimer: ReturnType<typeof setTimeout> | null = null
  const IMMERSIVE_HIDE_DELAY = 3000
  function showImmersiveControls() {
    player.setImmersiveControlsVisible(true)
    if (immersiveTimer)
      clearTimeout(immersiveTimer)
    immersiveTimer = null
    if (paused.value)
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

  watch([isImmersive, paused], ([immersive]) => {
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
    if (immersiveTimer)
      clearTimeout(immersiveTimer)
  })

  return { onImmersiveActivity, onImmersiveMovement }
}
