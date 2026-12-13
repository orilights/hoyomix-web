import { useEventListener } from '@vueuse/core'

export function usePlayerPopupKeyboard(
  panel: Ref<HTMLElement | null>,
  close: () => void,
  submenu?: { panel: Ref<HTMLElement | null>, close: () => void },
) {
  useEventListener(document, 'keydown', (event) => {
    const activeSubmenu = submenu?.panel.value?.contains(document.activeElement) ? submenu : null
    const menu = activeSubmenu?.panel.value ?? panel.value
    if (!menu)
      return
    if (activeSubmenu && (event.key === 'Escape' || event.key === 'ArrowRight')) {
      event.preventDefault()
      event.stopPropagation()
      activeSubmenu.close()
    }
    else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const index = items.indexOf(document.activeElement as HTMLButtonElement)
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[nextIndex]?.focus()
    }
    else if (event.key === 'Tab') {
      close()
    }
  })
}
