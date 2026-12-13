<script setup lang="ts">
import type { SongFilterParams } from '@/types/song-filter'
import { toast } from 'vue-sonner'
import { useFilteredSongsPlaybackQuery, useFilteredSongsQuery } from '@/composables/queries'
import { scrollPageToElement } from '@/composables/usePageScroll'
import { usePageSeo } from '@/composables/usePageSeo'
import { registerSongList } from '@/composables/useSongLocator'
import { t } from '@/i18n'
import { useMainStore } from '@/store/main'
import { usePlayerStore } from '@/store/player'
import { readSongFilter, songFilterQuery } from '@/utils/song-filter'

const route = useRoute()
const router = useRouter()
const store = useMainStore()
const player = usePlayerStore()
const filter = computed(() => readSongFilter(route.query))
const page = computed(() => typeof route.query.page === 'string' && /^[1-9]\d*$/.test(route.query.page) ? Math.min(100000, Number(route.query.page)) : 1)
const valid = computed(() => !filter.value.dateTo || filter.value.dateFrom <= filter.value.dateTo)
const { data, isFetching, isPending, isError, refetch } = useFilteredSongsQuery(filter, page, valid)
const playback = useFilteredSongsPlaybackQuery()
const songs = computed(() => data.value?.items ?? [])
const dates = computed(() => new Map(songs.value.map(song => [song.songId, song.publishDate])))
const pages = computed(() => data.value ? Math.max(1, Math.ceil(data.value.total / data.value.limit)) : 1)
const ascending = computed(() => filter.value.sort === 'album_asc')
const results = useTemplateRef('results')

function apply(params: SongFilterParams) {
  void router.push({ query: songFilterQuery(params) })
}
async function setPage(next: number) {
  await router.push({ query: songFilterQuery(filter.value, next) })
  if (results.value)
    scrollPageToElement(results.value, 16)
}
watch(data, (value) => {
  if (value?.page === page.value && page.value > pages.value)
    void router.replace({ query: songFilterQuery(filter.value, pages.value) })
}, { immediate: true })

const loadPlaybackSongs = computed(() => {
  const params = filter.value
  const total = data.value?.total ?? 0
  return async () => {
    if (total > 5000)
      throw new Error(t('SongFilter.limit'))
    return (await playback.mutateAsync(params)).songs
  }
})
async function playAll() {
  const path = route.fullPath
  try {
    const queue = await loadPlaybackSongs.value()
    if (route.fullPath !== path || !queue.length)
      return
    await player.replacePlaylist(queue)
    toast.success(t('AlbumList.queue_replaced'))
  }
  catch (error) {
    toast.error(error instanceof Error ? error.message : t('Regions.failed_to_load_songs'))
  }
}

registerSongList({ songIds: computed(() => songs.value.map(song => song.songId)) })
usePageSeo({ title: () => t('SongFilter.title'), description: () => t('SongFilter.description'), path: '/songs' })
onMounted(() => store.setBackground())
</script>

<template>
  <div class="max-w-5xl mx-auto space-y-4">
    <PageHeader :title="t('SongFilter.title')" :subtitle="t('SongFilter.description')" />
    <SongFilterControls :filter="filter" @apply="apply" />
    <p v-if="!valid" role="alert" class="text-sm text-red-500">
      {{ t('SongFilter.invalid') }}
    </p>
    <div v-else ref="results">
      <div class="flex flex-wrap items-center gap-2 mb-3">
        <span v-if="data" class="text-sm text-gray-500 dark:text-gray-400">{{ t('Random.song_alternate', { p0: data.total }, data.total) }}</span>
        <AppButton class="ml-auto" :aria-label="ascending ? t('Regions.album_release_oldest_first') : t('Regions.album_release_newest_first')" @click="apply({ ...filter, sort: ascending ? 'album_desc' : 'album_asc' })">
          <LucideArrowUp v-if="ascending" class="size-4" />
          <LucideArrowDown v-else class="size-4" />
          {{ t('SongFilter.date') }}
        </AppButton>
        <AppButton variant="primary" :disabled="!songs.length || isFetching || playback.isPending.value" @click="playAll">
          <LucidePlay class="size-4" fill="currentColor" />{{ t('AlbumActions.play_all') }}
        </AppButton>
      </div>
      <p v-if="isPending" role="status" class="py-12 text-center text-gray-400">
        {{ t('App.loading') }}
      </p>
      <div v-else-if="isError" class="py-12 text-center" role="alert">
        {{ t('Regions.failed_to_load_songs') }}
        <AppButton @click="refetch()">
          {{ t('App.retry') }}
        </AppButton>
      </div>
      <template v-else>
        <SongList :songs="songs" show-cover show-album :load-playback-songs="loadPlaybackSongs" :empty-text="t('SearchModal.no_results_found')">
          <template #song-description="{ song }">
            <p class="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
              {{ dates.get(song.songId) }}
            </p>
          </template>
        </SongList>
        <Pagination :model-value="page" :total-pages="pages" :disabled="isFetching" :aria-label="t('SongFilter.pages')" class="justify-center mt-5" @update:model-value="setPage" />
      </template>
    </div>
  </div>
</template>
