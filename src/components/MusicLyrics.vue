<script setup lang="ts">
import type { LyricProvider } from '@/types/core'
import { toast } from 'vue-sonner'
import { useLyricsQuery } from '@/composables/queries'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'
import { NotFoundError } from '@/utils/fetch'
import { mergeLyrics } from '@/utils/lyric'

const props = defineProps<{
  lyricProvider: LyricProvider | null
  lyricSongId: number | null
  hasNcmPlatform: boolean
  hasQqPlatform: boolean
}>()

const player = usePlayerStore()
const { lyricsSource } = storeToRefs(player)

const providerRef = toRef(props, 'lyricProvider')
const songIdRef = toRef(props, 'lyricSongId')
const expanded = ref(false)
const lyricsId = useId()

watch([providerRef, songIdRef], () => {
  expanded.value = false
})

const { data: lyricsData, isLoading: isLyricsLoading, isError: isLyricsError, error: lyricsError } = useLyricsQuery(providerRef, songIdRef)

const lyricList = computed(() => {
  if (!lyricsData.value)
    return []
  return mergeLyrics(lyricsData.value.content, lyricsData.value.translation ?? '').filter(line => line.text)
})
const visibleLyrics = computed(() => expanded.value ? lyricList.value : lyricList.value.slice(0, 5))

watch(isLyricsError, (val) => {
  if (!val || lyricsError.value instanceof NotFoundError)
    return
  toast.error(t('MusicLyrics.failed_to_load_lyrics', { p0: lyricsError.value?.message ?? t('App.unknown_error') }))
})
</script>

<template>
  <div class="bg-black/5 dark:bg-white/5 rounded-xl overflow-hidden p-4">
    <div v-if="hasNcmPlatform || hasQqPlatform" class="mb-2">
      <div class="flex items-center gap-0.5">
        <button
          class="p-1 rounded transition-colors cursor-pointer"
          :class="lyricsSource === 'ncm' ? 'bg-red-500/10' : hasNcmPlatform ? '' : 'cursor-not-allowed'"
          :disabled="!hasNcmPlatform"
          :title="hasNcmPlatform ? t('MusicLyrics.use_netease_cloud_music_lyrics') : t('MusicLyrics.no_netease_cloud_music_data_for_this_song')"
          @click="player.setLyricsSource('ncm')"
        >
          <IconNcm class="size-5 text-red-500" />
        </button>
        <button
          class="p-1 rounded transition-colors cursor-pointer"
          :class="lyricsSource === 'qq' ? 'bg-[#02B053]/10' : hasQqPlatform ? '' : 'cursor-not-allowed'"
          :disabled="!hasQqPlatform"
          :title="hasQqPlatform ? t('MusicLyrics.use_qq_music_lyrics') : t('MusicLyrics.no_qq_music_data_for_this_song')"
          @click="player.setLyricsSource('qq')"
        >
          <IconQQ class="size-5" />
        </button>
      </div>
    </div>
    <AsyncFade>
      <div v-if="!lyricProvider" class="text-gray-400 text-sm text-center py-4">
        {{ t('MusicLyrics.no_data') }}
      </div>
      <div v-else-if="isLyricsLoading" role="status" class="flex items-center justify-center py-4 text-gray-400">
        <LucideLoader2 class="size-4 animate-spin mr-1" />{{ t('App.loading') }}
      </div>
      <div v-else>
        <div :id="lyricsId">
          <div v-if="lyricList.length === 0" class="text-gray-400 text-sm text-center py-4">
            {{ t('MusicLyrics.no_data') }}
          </div>
          <div v-for="line, index in visibleLyrics" v-else :key="index" class="my-1 whitespace-pre-line">
            <span>{{ line.text }}</span>
            <span v-if="line.translation" class="text-gray-500 dark:text-gray-400 ml-2">/ {{ line.translation }}</span>
          </div>
        </div>
        <button
          v-if="lyricList.length > 5"
          type="button"
          class="mt-2 text-sm text-blue-500 hover:text-blue-600 cursor-pointer"
          :aria-expanded="expanded"
          :aria-controls="lyricsId"
          @click="expanded = !expanded"
        >
          {{ expanded ? t('MusicLyrics.collapse_lyrics') : t('MusicLyrics.expand_lyrics') }}
        </button>
      </div>
    </AsyncFade>
  </div>
</template>
