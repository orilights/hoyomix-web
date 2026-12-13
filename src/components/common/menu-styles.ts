export function menuPanelClass(dark = false) {
  return [
    'z-[1001] w-max rounded-xl border p-1 shadow-xl text-sm overflow-y-auto overscroll-contain',
    dark
      ? 'border-gray-700 bg-gray-800 text-gray-100'
      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[var(--theme-surface)] text-gray-900 dark:text-gray-100',
  ]
}

export function menuItemClass(dark = false, disabled = false, active = false) {
  return [
    'flex items-center gap-3 rounded-lg px-3 py-2 break-words transition-colors',
    disabled
      ? 'opacity-40 cursor-not-allowed'
      : [
          'cursor-pointer',
          active ? 'bg-blue-500/10' : dark ? 'hover:bg-white/5' : 'hover:bg-black/5 dark:hover:bg-white/5',
        ],
  ]
}
