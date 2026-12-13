<script setup lang="ts">
import type { SongMapInfo, TagInfo } from '@/types/core'
import type { SongTag } from '@/types/song-tag'
import type { VideoTagData } from '@/types/tag'
import { t } from '@/i18n'
import { formatDuration } from '@/utils'
import { videoSourceName } from '@/utils/video-source'

defineProps<{
  tags: TagInfo[]
  songTags?: SongTag[]
  maps?: SongMapInfo[]
  albumId?: number
}>()

function getVideoData(tagData: any): VideoTagData {
  return tagData as VideoTagData
}

function getFirstCover(videoData: VideoTagData): string {
  for (const source of videoData.sources) {
    if (source.coverUrl)
      return source.coverUrl
  }
  return ''
}

const videoVisible = ref(false)
const videoTag = shallowRef<TagInfo>()
const initialIndex = ref(0)

function openVideo(tag: TagInfo, index: number) {
  videoTag.value = tag
  initialIndex.value = index
  videoVisible.value = true
}

const route = useRoute()
watch(() => route.path, () => {
  videoVisible.value = false
})
</script>

<template>
  <div class="flex flex-wrap gap-x-2 gap-y-1 text-sm">
    <RouterLink
      v-for="tag in songTags"
      :key="`song-tag-${tag.id}`"
      :to="{ name: 'SongTagDetail', params: { code: tag.code } }"
      class="px-2 py-0.5 bg-black/5 dark:bg-white/5 rounded-xl inline-flex items-center gap-1 hover:bg-black/10 hover:dark:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 transition-colors"
    >
      <LucideTag class="size-3.5 shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
      {{ tag.name }}<span v-if="!tag.enabled" class="text-gray-400">{{ t('SongTagEditDialog.disabled') }}</span>
    </RouterLink>

    <div
      v-for="(map, mi) in maps"
      :key="`map-${mi}`"
      class="px-2 py-0.5 bg-black/5 dark:bg-white/5 rounded-xl flex flex-wrap items-center gap-1"
    >
      <LucideMapPin class="size-3.5 shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
      <template v-for="(segment, si) in map.path" :key="si">
        <LucideChevronRight v-if="si > 0" class="h-3 w-3 text-gray-400" />
        <RouterLink
          v-if="map.pathIds?.[si] && map.game === 'genshin'"
          :to="{ name: 'Regions', query: { game: map.game, region: map.pathIds[si] } }"
          class="rounded hover:text-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 transition-colors"
          :aria-label="t('TagList.view_songs_for', { p0: map.path.slice(0, si + 1).join(' / ') })"
        >
          {{ segment }}
        </RouterLink>
        <span v-else>{{ segment }}</span>
      </template>
      <span v-if="map.note" class="text-gray-500 dark:text-gray-400">（{{ map.note }}）</span>
    </div>

    <template v-for="(tagInfo, index) in tags" :key="index">
      <div v-if="tagInfo.tagType === 'version'" class="px-2 py-0.5 bg-black/5 dark:bg-white/5 rounded-xl">
        {{ t('TagList.release_version', { p0: tagInfo.tagName }) }}
      </div>

      <AlbumSeriesHoverCard
        v-if="tagInfo.tagType === 'series' && albumId"
        :series-name="tagInfo.tagName"
        :current-album-id="albumId"
      />

      <RouterLink
        v-else-if="tagInfo.tagType === 'series'"
        :to="{ name: 'AlbumSeries', params: { seriesName: tagInfo.tagName } }"
        class="px-2 py-0.5 bg-black/5 dark:bg-white/5 rounded-xl hover:bg-black/10 hover:dark:bg-white/10 transition-colors"
      >
        {{ t('AlbumSeriesHoverCard.album_series', { p0: tagInfo.tagName }) }}
      </RouterLink>

      <div
        v-if="tagInfo.tagType === 'video' && tagInfo.tagData"
        class="relative w-full overflow-hidden rounded-xl p-4"
      >
        <img
          v-if="getFirstCover(getVideoData(tagInfo.tagData))"
          :src="getFirstCover(getVideoData(tagInfo.tagData))"
          :alt="tagInfo.tagName"
          loading="lazy"
          class="absolute inset-0 w-full h-full object-cover"
          referrerpolicy="no-referrer"
        >
        <div class="absolute inset-0 bg-gradient-to-r from-black/70 via-black/60 to-black/40" />
        <div class="relative flex flex-col gap-2">
          <p class="text-white text-sm font-medium truncate">
            {{ tagInfo.tagName }}
          </p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="(source, si) in getVideoData(tagInfo.tagData).sources"
              :key="si"
              class="flex items-center gap-1 px-2 py-1 rounded-full bg-white/15 hover:bg-white/30 transition-colors cursor-pointer text-white text-xs"
              @click="openVideo(tagInfo, si)"
            >
              <img v-if="source.source === 'mys'" src="/images/icon/mys.png" class="w-4 h-4 object-contain rounded-full">
              <img v-else-if="source.source === 'bilibili'" src="/images/icon/bilibili.png" class="w-4 h-4 object-contain rounded-full">
              <LucideGlobe v-else class="w-4 h-4" />
              <span>{{ videoSourceName(source.source) }}</span>
              <template v-if="source.duration">
                <span class="text-white/60">·</span>
                <span>{{ formatDuration(source.duration) }}</span>
              </template>
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
  <AppDialog v-if="videoTag" v-model="videoVisible" size="xl" hide-header-border>
    <template #title>
      <span class="line-clamp-2 break-words">{{ videoTag.tagName }}</span>
    </template>
    <SongVideoPlayer
      v-if="videoVisible"
      :title="videoTag.tagName"
      :sources="getVideoData(videoTag.tagData).sources"
      :initial-index="initialIndex"
    />
  </AppDialog>
</template>
