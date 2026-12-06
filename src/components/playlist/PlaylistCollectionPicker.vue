<script setup lang="ts">
import type { PlaylistCollectionItem, PlaylistListItem, PlaylistsQueryParams } from '@/types/core'
import { refDebounced } from '@vueuse/core'
import { useMyPlaylistsQuery, usePublicPlaylistsQuery } from '@/composables/queries'
import { t } from '@/i18n'

const props = defineProps<{ includedIds: string[] }>()
const emit = defineEmits<{ add: [items: PlaylistCollectionItem[]] }>()
const visible = defineModel<boolean>({ required: true })
const tab = ref('mine')
const search = ref('')
const publicSearch = refDebounced(computed(() => search.value.trim()), 250)
const page = ref(1)
const selected = ref(new Map<string, PlaylistListItem>())
const tabs = computed(() => [
  { key: 'mine', label: t('Playlists.mine') },
  { key: 'public', label: t('PlaylistCollection.public_playlists') },
])
const included = computed(() => new Set(props.includedIds))
const params = computed<PlaylistsQueryParams>(() => ({ name: publicSearch.value, page: page.value, limit: 20 }))
watch(publicSearch, () => {
  page.value = 1
}, { flush: 'sync' })
watch(tab, () => {
  search.value = ''
  page.value = 1
})
watch(visible, (open) => {
  if (open) {
    selected.value.clear()
    tab.value = 'mine'
    search.value = ''
    page.value = 1
  }
})

const mine = useMyPlaylistsQuery(computed(() => visible.value && tab.value === 'mine'))
const community = usePublicPlaylistsQuery(params, computed(() => visible.value && tab.value === 'public'))
const active = computed(() => tab.value === 'mine' ? mine : community)
const rows = computed(() => {
  if (tab.value === 'public')
    return community.data.value?.items ?? []
  const filter = search.value.trim().toLowerCase()
  return (mine.data.value ?? []).filter(playlist => playlist.type !== 'favorites' && playlist.name.toLowerCase().includes(filter))
})
const totalPages = computed(() => Math.max(1, Math.ceil((community.data.value?.total ?? 0) / 20)))

function toggle(playlist: PlaylistListItem) {
  if (selected.value.has(playlist.id))
    selected.value.delete(playlist.id)
  else
    selected.value.set(playlist.id, playlist)
}

function addSelected() {
  emit('add', [...selected.value.values()]
    .filter(playlist => !included.value.has(playlist.id))
    .map(({ id, name, coverAlbumId }) => ({
      status: 'available',
      playlistId: id,
      playlist: { id, name, coverAlbumId },
    })))
  visible.value = false
}
</script>

<template>
  <AppDialog v-model="visible" :title="t('PlaylistCollection.add_playlists')" :close-on-click-overlay="false" size="md">
    <div class="px-4 pt-3">
      <SegmentSwitch v-model="tab" :options="tabs" />
      <input
        v-model="search"
        type="search"
        :aria-label="t('PlaylistCollection.search_playlists')"
        :placeholder="t('PlaylistCollection.search_playlists')"
        class="mt-3 w-full rounded-lg border border-gray-500/25 bg-transparent px-3 py-2 text-sm"
      >
    </div>
    <div class="h-[min(40vh,20rem)] overflow-y-auto p-3">
      <div
        v-if="active.isPending.value || (tab === 'public' && search.trim() !== publicSearch)"
        class="flex h-full items-center justify-center gap-2 text-sm text-gray-500"
        role="status"
      >
        <LucideLoader2 class="size-4 animate-spin" />{{ t('App.loading') }}
      </div>
      <div v-else-if="active.isError.value" class="py-6 text-center" role="alert">
        {{ t('Music.failed_to_load_playlist') }}
        <AppButton variant="ghost" @click="active.refetch()">
          {{ t('App.retry') }}
        </AppButton>
      </div>
      <p v-else-if="!rows.length" class="py-6 text-center text-sm text-gray-500">
        {{ t('PlaylistCollection.no_matches') }}
      </p>
      <label
        v-for="playlist in rows" v-else :key="playlist.id"
        class="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-gray-500/10"
      >
        <input
          type="checkbox"
          :checked="included.has(playlist.id) || selected.has(playlist.id)"
          :disabled="included.has(playlist.id)"
          @change="toggle(playlist)"
        >
        <PlaylistCollectionCover :album-id="playlist.coverAlbumId" class="w-9" />
        <span class="truncate text-sm" :title="playlist.name">{{ playlist.name }}</span>
      </label>
    </div>
    <div v-if="tab === 'public' && (totalPages > 1 || page > 1)" class="flex items-center justify-center gap-3 px-4 pb-2 text-sm">
      <AppButton icon-only variant="ghost" :aria-label="t('PlaylistCollection.previous_page')" :disabled="page === 1" @click="page--">
        <LucideChevronLeft class="size-4" />
      </AppButton>
      <span aria-live="polite">{{ page }} / {{ Math.max(page, totalPages) }}</span>
      <AppButton icon-only variant="ghost" :aria-label="t('PlaylistCollection.next_page')" :disabled="page >= totalPages" @click="page++">
        <LucideChevronRight class="size-4" />
      </AppButton>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2 px-4 py-3">
        <AppButton variant="outline" @click="visible = false">
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton>
        <AppButton variant="primary" :disabled="!selected.size" @click="addSelected">
          {{ t('PlaylistCollection.add_selected', { count: selected.size }, selected.size) }}
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>
