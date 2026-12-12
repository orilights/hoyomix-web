<script setup lang="ts">
import type { LibraryVideo } from '@/types/tag'
import { refDebounced } from '@vueuse/core'
import { useVideoSourcesQuery, useVideosQuery } from '@/composables/queries'
import { t } from '@/i18n'
import { useMainStore } from '@/store/main'
import { formatDuration } from '@/utils'
import { videoSourceName } from '@/utils/video-source'

const props = defineProps<{ game: string, used: Set<string> }>()
const emit = defineEmits<{ select: [video: LibraryVideo], close: [] }>()
const main = useMainStore()
const sources = useVideoSourcesQuery()
const games = computed(() => [...new Set(sources.data.value?.items.map(s => s.sourceName))])
const platforms = computed(() => new Map(sources.data.value?.items.map(s => [s.sourceType, s.source])))
const game = ref<string>()
const platform = ref('')
const keyword = ref('')
const search = refDebounced(keyword, 300)
const selected = ref<LibraryVideo>()
const filter = computed(() => ({
  sourceName: game.value ?? (games.value.includes(props.game) ? props.game : ''),
  sourceType: platform.value,
  title: search.value.trim(),
}))
const waiting = computed(() => keyword.value !== search.value)
const { data, isPending, isError, isFetchingNextPage, hasNextPage, fetchNextPage, refetch, isFetchNextPageError } = useVideosQuery(filter, computed(() => !!sources.data.value && !waiting.value))
const results = computed(() => data.value?.pages.flatMap(page => page.items) ?? [])
const list = ref<HTMLElement>()
watch([keyword, filter], () => {
  selected.value = undefined
  if (list.value)
    list.value.scrollTop = 0
})
</script>

<template>
  <AppDialog :model-value="true" size="lg" :title="t('SongVideoEditDialog.choose')" @update:model-value="emit('close')">
    <div class="flex flex-col gap-3 p-4 max-h-[calc(100dvh-11rem)] overflow-y-auto text-sm">
      <div class="grid grid-cols-2 gap-2">
        <select :value="filter.sourceName" class="field" :aria-label="t('SongVideoEditDialog.games')" @change="game = ($event.target as HTMLSelectElement).value">
          <option value="">
            {{ t('SongVideoEditDialog.games') }}
          </option>
          <option v-for="code in games" :key="code" :value="code">
            {{ main.productNameMap[code] || code }}
          </option>
        </select>
        <select v-model="platform" class="field" :aria-label="t('SongVideoEditDialog.platforms')">
          <option value="">
            {{ t('SongVideoEditDialog.platforms') }}
          </option>
          <option v-for="[type, source] in platforms" :key="type" :value="type">
            {{ videoSourceName(source) }}
          </option>
        </select>
        <input v-model="keyword" class="field col-span-2" type="search" :placeholder="t('SongVideoEditDialog.search')" :aria-label="t('SongVideoEditDialog.search')">
      </div>
      <div ref="list" class="h-[48vh] min-h-24 overflow-y-auto overscroll-contain space-y-2">
        <div v-if="sources.isError.value || (isError && !isFetchNextPageError)" class="text-center py-6">
          <p class="mb-2">
            {{ t('SongVideoEditDialog.failed') }}
          </p>
          <AppButton @click="sources.isError.value ? sources.refetch() : refetch()">
            {{ t('App.retry') }}
          </AppButton>
        </div>
        <p v-else-if="waiting || isPending" class="text-center py-6">
          {{ t('App.loading') }}
        </p>
        <p v-else-if="!results.length" class="text-center py-6">
          {{ t('SongVideoEditDialog.empty') }}
        </p>
        <template v-else>
          <div v-for="v in results" :key="v.sourceName + v.link" class="flex items-center p-2 gap-1 rounded-xl" :class="selected?.link === v.link ? 'bg-blue-500/10' : 'bg-gray-500/5'">
            <label class="flex items-center gap-2 flex-1 min-w-0" :class="used.has(v.link) ? 'opacity-60' : 'cursor-pointer'">
              <input v-model="selected" type="radio" name="library-video" class="accent-blue-500" :value="v" :disabled="used.has(v.link)">
              <LazyImg v-if="v.coverUrl" :src="v.coverUrl" referrerpolicy="no-referrer" alt="" class="w-16 sm:w-24 aspect-video rounded-lg" />
              <span class="min-w-0 break-words">
                {{ v.title }}
                <span class="block text-xs opacity-70 mt-1">
                  {{ main.productNameMap[v.sourceName] || v.sourceName }} · {{ videoSourceName(v.source) }}
                  <template v-if="v.duration != null"> · {{ formatDuration(v.duration) }}</template>
                  <template v-if="used.has(v.link)"> · {{ t('SongVideoEditDialog.used') }}</template>
                </span>
              </span>
            </label>
            <a :href="v.link" target="_blank" rel="noopener noreferrer" class="p-2 hover:text-blue-500" :aria-label="v.title"><LucideExternalLink class="size-4" /></a>
          </div>
          <AppButton v-if="hasNextPage || isFetchNextPageError" class="w-full" :disabled="isFetchingNextPage" @click="fetchNextPage()">
            {{ isFetchingNextPage ? t('App.loading') : isFetchNextPageError ? t('App.retry') : t('NotificationPanel.load_more') }}
          </AppButton>
        </template>
      </div>
    </div>
    <template #footer>
      <div class="px-5 py-3 flex justify-end gap-2">
        <AppButton @click="emit('close')">
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton>
        <AppButton variant="primary" :disabled="!selected || waiting" @click="selected && emit('select', selected)">
          {{ t('SongVideoEditDialog.confirm') }}
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>

<style scoped>
.field {
  min-width: 0;
  padding: 0.5rem;
  border-radius: 0.6rem;
  background: rgb(128 128 128 / 10%);
}
option {
  color: CanvasText;
  background: Canvas;
}
</style>
