export function useSongSelection(sourceId: Ref<string | number | null>, showSongs: () => void) {
  const showMultiSelect = ref(false)
  const selectedIds = ref(new Set<number>())

  function resetSelection() {
    showMultiSelect.value = false
    selectedIds.value = new Set()
  }

  function toggleMultiSelect() {
    if (showMultiSelect.value) {
      resetSelection()
      return
    }
    showSongs()
    showMultiSelect.value = true
  }

  watch(sourceId, resetSelection)
  return { showMultiSelect, selectedIds, toggleMultiSelect, resetSelection }
}
