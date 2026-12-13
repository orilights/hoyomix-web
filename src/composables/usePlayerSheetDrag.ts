import type { Ref } from 'vue'

export function usePlayerSheetDrag(panelRef: Ref<HTMLElement | null>, visible: Ref<boolean>, enabled: Ref<boolean>, dismiss: () => void) {
  let dragOffset = 0
  let dragStartOffset = 0
  let headerPointerId: number | null = null
  let headerPointerTarget: HTMLElement | null = null
  let headerPointerStart: { x: number, y: number } | null = null
  let dragDirection: 'pending' | 'vertical' = 'pending'

  function setDragOffset(offset: number) {
    dragOffset = offset
    panelRef.value?.style.setProperty('--sheet-drag-offset', `${offset}px`)
  }

  function releaseHeaderPointer() {
    const pointerId = headerPointerId
    const target = headerPointerTarget
    headerPointerId = null
    headerPointerTarget = null
    headerPointerStart = null
    panelRef.value?.classList.remove('player-sheet-dragging')
    if (pointerId !== null && target?.hasPointerCapture(pointerId))
      target.releasePointerCapture(pointerId)
  }

  function cancelHeaderDrag() {
    releaseHeaderPointer()
    setDragOffset(0)
  }

  function onHeaderPointerDown(event: PointerEvent) {
    if (!enabled.value || event.pointerType === 'mouse')
      return
    if (!event.isPrimary) {
      cancelHeaderDrag()
      return
    }
    const panel = panelRef.value
    if (!panel)
      return
    // A new grab interrupts a rebound at its visible position, not its target (0px).
    const transform = getComputedStyle(panel).transform
    dragStartOffset = transform === 'none' ? 0 : Math.max(0, new DOMMatrixReadOnly(transform).m42)
    panel.classList.add('player-sheet-dragging')
    setDragOffset(dragStartOffset)
    headerPointerStart = { x: event.clientX, y: event.clientY }
    headerPointerId = event.pointerId
    headerPointerTarget = event.currentTarget as HTMLElement
    dragDirection = 'pending'
  }

  function onHeaderPointerMove(event: PointerEvent) {
    if (event.pointerId !== headerPointerId || !headerPointerStart)
      return
    const deltaX = event.clientX - headerPointerStart.x
    const deltaY = event.clientY - headerPointerStart.y
    if (dragDirection === 'pending') {
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 8)
        return
      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        cancelHeaderDrag()
        return
      }
      dragDirection = 'vertical'
      // Retarget the click only after a drag, so taps still reach the original button.
      headerPointerTarget?.setPointerCapture(event.pointerId)
    }
    setDragOffset(Math.max(0, dragStartOffset + deltaY))
  }

  function onHeaderPointerUp(event: PointerEvent) {
    if (event.pointerId !== headerPointerId)
      return
    releaseHeaderPointer()
    if (dragDirection === 'vertical' && dragOffset > 80)
      dismiss()
    else
      setDragOffset(0)
  }

  function onHeaderPointerCancel(event: PointerEvent) {
    if (event.pointerId === headerPointerId && (event.type !== 'lostpointercapture' || event.target === event.currentTarget))
      cancelHeaderDrag()
  }

  watch(enabled, cancelHeaderDrag)
  watch(visible, (open) => {
    if (open)
      cancelHeaderDrag()
    else
      releaseHeaderPointer()
  })
  onBeforeUnmount(releaseHeaderPointer)

  return {
    pointerdown: onHeaderPointerDown,
    pointermove: onHeaderPointerMove,
    pointerup: onHeaderPointerUp,
    pointercancel: onHeaderPointerCancel,
    lostpointercapture: onHeaderPointerCancel,
  }
}
