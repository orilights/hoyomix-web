<script setup lang="ts">
import { useMainStore } from '@/store/main'
import { getCoverUrl } from '@/utils/resources'

const props = defineProps<{ albumId: number | null }>()
const store = useMainStore()
const album = computed(() => store.albumList.find(album => album.id === props.albumId))
const cover = computed(() => album.value ? getCoverUrl(album.value.platforms, '256px', album.value.coverUrl) : '')
</script>

<template>
  <div class="aspect-square shrink-0 overflow-hidden rounded-xl bg-gray-500/10">
    <CoverImage v-if="cover" :src="cover" />
    <div v-else class="size-full flex items-center justify-center text-blue-400" aria-hidden="true">
      <LucideLibraryBig class="size-2/5" />
    </div>
  </div>
</template>
