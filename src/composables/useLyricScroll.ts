/** 把歌词滚动到中线，时长由调用方按歌词类型决定。 */
function animateWordLyricScroll(element: HTMLElement, target: number, duration: number): () => void {
  const from = element.scrollTop
  const to = Math.max(0, Math.min(target, element.scrollHeight - element.clientHeight))
  const start = performance.now()
  let frame = 0
  function tick(now: number) {
    const progress = Math.min(1, Math.max(0, (now - start) / duration))
    const eased = 1 - (1 - progress) ** 3
    element.scrollTop = from + (to - from) * eased
    if (progress < 1)
      frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

export function useLyricScroll(
  lyricContainer: Ref<HTMLElement | null>,
  reducedMotion: Ref<string>,
  getTarget: () => number | undefined,
  notifyScroll: () => void,
) {
  // 用户手动滚动检测
  const userScrolling = ref(false)
  let userScrollTimer: ReturnType<typeof setTimeout> | undefined
  let scrollFallbackTimer: ReturnType<typeof setTimeout> | undefined
  const SCROLL_PAUSE_DURATION = 3000
  const SCROLL_FALLBACK_DURATION = 5000
  const SCROLL_DURATION = 600
  let cancelScrollAnimation: (() => void) | undefined

  function onUserScroll() {
    cancelScrollAnimation?.()
    userScrolling.value = true
    if (userScrollTimer)
      clearTimeout(userScrollTimer)
    userScrollTimer = setTimeout(() => {
      userScrolling.value = false
    }, SCROLL_PAUSE_DURATION)
    clearTimeout(scrollFallbackTimer)
    scrollFallbackTimer = setTimeout(scrollToCurrentLine, SCROLL_FALLBACK_DURATION)
    notifyScroll()
  }

  let touchStartX = 0
  let touchStartY = 0
  let touchMoved = false
  const skipNextClick = ref(false)

  function onTouchStart(e: TouchEvent) {
    skipNextClick.value = false
    touchStartX = e.touches[0].clientX
    touchStartY = e.touches[0].clientY
    touchMoved = false
  }

  function onTouchMove(e: TouchEvent) {
    const deltaX = Math.abs(e.touches[0].clientX - touchStartX)
    const deltaY = Math.abs(e.touches[0].clientY - touchStartY)
    if (Math.max(deltaX, deltaY) > 5) {
      touchMoved = true
      onUserScroll()
    }
  }

  function onTouchEnd() {
    if (touchMoved)
      skipNextClick.value = true
  }

  function scrollToCurrentLine(smooth = true) {
    cancelScrollAnimation?.()
    cancelScrollAnimation = undefined
    const target = getTarget()
    if (target === undefined || !lyricContainer.value)
      return
    clearTimeout(scrollFallbackTimer)
    if (smooth && reducedMotion.value !== 'reduce')
      cancelScrollAnimation = animateWordLyricScroll(lyricContainer.value, target, SCROLL_DURATION)
    else
      lyricContainer.value.scrollTop = target
  }

  function resetUserScroll() {
    userScrolling.value = false
    if (userScrollTimer)
      clearTimeout(userScrollTimer)
  }

  watch(reducedMotion, (value) => {
    if (value === 'reduce') {
      cancelScrollAnimation?.()
      if (!userScrolling.value)
        scrollToCurrentLine(false)
    }
  })

  onUnmounted(() => {
    cancelScrollAnimation?.()
    clearTimeout(userScrollTimer)
    clearTimeout(scrollFallbackTimer)
  })

  return { userScrolling, scrollToCurrentLine, resetUserScroll, onUserScroll, onTouchStart, onTouchMove, onTouchEnd, skipNextClick }
}
