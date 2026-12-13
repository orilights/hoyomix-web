<script setup lang="ts">
import type { VideoSource } from '@/types/tag'
import { useVideoUrlQuery } from '@/composables/queries'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'
import { getAudioPlayer } from '@/utils/player'
import { videoSourceName } from '@/utils/video-source'

const props = defineProps<{ title: string, sources: VideoSource[], initialIndex: number }>()
const index = ref(props.initialIndex)
const source = computed(() => props.sources[index.value]!)
const bilibiliUrl = computed(() => source.value.source === 'bilibili'
  ? `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(source.value.id)}&autoplay=1`
  : '')
const { data: url, isError, isFetching, refetch } = useVideoUrlQuery(source)
const mediaFailed = ref(false)
const video = ref<HTMLVideoElement>()
const music = usePlayerStore()

function pauseMusic() {
  getAudioPlayer().pause()
}

function stopVideo() {
  const el = video.value
  if (!el)
    return
  el.pause()
  el.removeAttribute('src')
  el.load()
}

watch(source, () => {
  stopVideo()
  mediaFailed.value = false
})
onBeforeUnmount(stopVideo)

// 跨域 iframe 无法监听原生播放事件，在加载外链播放器时暂停音乐。
watch(bilibiliUrl, (url) => {
  if (url)
    pauseMusic()
}, { immediate: true })

// 切换到视频前仍在加载的歌曲可能稍后才开始播放。
watch(() => music.isPlaying, (playing) => {
  if (playing && (bilibiliUrl.value || (video.value && !video.value.paused)))
    pauseMusic()
})

function retry() {
  mediaFailed.value = false
  void refetch()
}
</script>

<template>
  <div class="max-h-[calc(100dvh-8rem)] overflow-y-auto">
    <div class="w-full aspect-video max-h-[65dvh] bg-black text-white flex items-center justify-center">
      <iframe
        v-if="bilibiliUrl"
        :key="bilibiliUrl"
        :src="bilibiliUrl"
        :title="title"
        tabindex="0"
        class="size-full border-0"
        allow="autoplay; fullscreen; picture-in-picture"
        allowfullscreen
      />
      <LucideLoaderCircle v-else-if="isFetching" class="size-6 animate-spin" role="status" :aria-label="t('App.loading')" />
      <div v-else-if="isError || mediaFailed" class="flex flex-col items-center gap-2 text-sm">
        <span role="alert">{{ t('SongVideoPlayer.failed') }}</span>
        <button class="rounded-full bg-white/15 hover:bg-white/25 px-4 py-1.5" @click="retry">
          {{ t('App.retry') }}
        </button>
      </div>
      <video
        v-else-if="url"
        :key="source.link"
        ref="video"
        :volume="0.5"
        :src="url"
        :poster="source.coverUrl || undefined"
        :aria-label="title"
        tabindex="0"
        class="size-full object-contain"
        controls
        autoplay
        playsinline
        @playing="pauseMusic"
        @error="mediaFailed = true"
      />
    </div>
    <div class="flex items-center flex-wrap gap-2 px-4 py-3 text-sm">
      <button
        v-for="(item, i) in sources"
        :key="item.link"
        :aria-pressed="index === i"
        class="rounded-full px-3 py-1.5 transition-colors"
        :class="index === i ? 'bg-blue-500 text-white' : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'"
        @click="index = i"
      >
        {{ videoSourceName(item.source) }}
      </button>
      <a :href="source.link" target="_blank" rel="noopener noreferrer" class="ml-auto inline-flex items-center gap-1 py-1.5 hover:text-blue-500">
        {{ t('SongVideoPlayer.original') }}
        <LucideExternalLink class="size-4" />
      </a>
    </div>
  </div>
</template>
