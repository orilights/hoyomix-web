<script setup lang="ts">
import type { SongListItemInfo } from '@/types/core'
import { toast } from 'vue-sonner'
import SongQueueAddDialog from '@/components/SongQueueAddDialog.vue'
import { useAlbumInfoQuery, useCommentThreadsQuery, usePlaylistDetailQuery, useSongInfoQuery } from '@/composables/queries'
import { usePageSeo } from '@/composables/usePageSeo'
import { usePendingEditRequest } from '@/composables/usePendingEditRequest'
import { useSongDetailNavigation } from '@/composables/useSongDetailNavigation'
import { asyncFadeHeightKey } from '@/constants/async-fade'
import { vPageEnter } from '@/directives/page-enter'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { useMainStore } from '@/store/main'
import { usePlayerStore } from '@/store/player'
import { NotFoundError } from '@/utils/fetch'
import { selectLyricProvider } from '@/utils/lyric'
import { buildPlaylistItem } from '@/utils/player-utils'
import { getCoverUrl, getProductCode, getProductIconUrl } from '@/utils/resources'
import { formatDuration } from '@/utils/time'

provide(asyncFadeHeightKey, true)

const route = useRoute()
const router = useRouter()
const store = useMainStore()
const player = usePlayerStore()
const auth = useAuthStore()
const editDialogs = useTemplateRef('editDialogs')
const queueAddDialog = useTemplateRef<InstanceType<typeof SongQueueAddDialog>>('queueAddDialog')

const { lyricsSource } = storeToRefs(player)

const isPlaylistContext = computed(() => route.name === 'PlaylistMusicInfo')
const detailPlaylistId = computed(() => (isPlaylistContext.value ? (route.params.playlistId as string) : null))
const { data: playlistDetail, isLoading: isPlaylistLoading, isError: isPlaylistError, refetch: refetchPlaylist } = usePlaylistDetailQuery(detailPlaylistId)

const musicId = computed(() => Number(route.params.musicId))
const currentPlaylistSong = computed(() => {
  if (!isPlaylistContext.value || !playlistDetail.value)
    return null
  return playlistDetail.value.songs.find(song => song.songId === musicId.value) || null
})

const { data: songInfo, isLoading: isSongLoading, isError: isSongError, error: songError } = useSongInfoQuery(musicId)

const albumId = computed(() => {
  if (isPlaylistContext.value)
    return currentPlaylistSong.value?.albumId ?? null
  return songInfo.value?.albumId ?? (Number(route.params.albumId as string) || null)
})

const { data: albumInfo, isLoading, isError: isAlbumError, error: albumError } = useAlbumInfoQuery(albumId)
const hasSongTags = computed(() => !!(songInfo.value?.tags.length || songInfo.value?.maps?.length || songInfo.value?.songTags?.length))
const showDiscName = computed(() => new Set(albumInfo.value?.songs.map(song => song.disc)).size > 1)

const musicInfo = computed<SongListItemInfo | null>(() => {
  if (isPlaylistContext.value) {
    const song = currentPlaylistSong.value
    if (!song)
      return null
    return {
      id: song.songId,
      name: song.songName,
      description: song.songDescription,
      disc: '',
      track: 0,
      duration: song.duration,
      platforms: song.platforms,
    }
  }
  if (albumInfo.value) {
    return albumInfo.value.songs.find(song => song.id === musicId.value) || null
  }
  return null
})

const lyricProvider = computed(() => {
  return musicInfo.value?.platforms ? selectLyricProvider(musicInfo.value.platforms, lyricsSource.value) : null
})
const lyricSongId = computed(() => musicInfo.value?.id ?? null)

const hasNcmPlatform = computed(() => !!musicInfo.value?.platforms?.ncm)
const hasQQPlatform = computed(() => !!musicInfo.value?.platforms?.qq)

watch([isAlbumError, isSongLoading], ([val, songLoading]) => {
  if (!val || songLoading)
    return
  if (albumError.value instanceof NotFoundError)
    router.replace({ path: '/404', query: { errorMessage: albumError.value?.message } })
  else
    toast.error(t('Music.failed_to_load_song_details', { p0: albumError.value?.message ?? t('App.unknown_error') }))
})

// 专辑加载成功但歌曲不存在于该专辑中，跳转 404 页面
watch([() => route.params.albumId, () => songInfo.value?.albumId], ([routeAlbumId, currentAlbumId]) => {
  if (!isPlaylistContext.value && currentAlbumId && Number(routeAlbumId) !== currentAlbumId) {
    router.replace({
      name: 'MusicInfo',
      params: { albumId: currentAlbumId, musicId: musicId.value },
      query: route.query,
      hash: route.hash,
    })
  }
}, { immediate: true })

watch([() => !!albumInfo.value, musicInfo, isSongLoading], ([hasAlbum, song, songLoading]) => {
  if (!isPlaylistContext.value && hasAlbum && !song && !songLoading) {
    router.replace({ path: '/404', query: { get errorMessage() {
      return t('Music.song_not_found')
    } } })
  }
})

// 歌单加载成功但歌曲不存在于该歌单中，跳转 404 页面
watch([() => !!playlistDetail.value, musicInfo], ([hasPlaylist, song]) => {
  if (isPlaylistContext.value && hasPlaylist && !song) {
    router.replace({ path: '/404', query: { get errorMessage() {
      return t('Music.song_not_found')
    } } })
  }
})

watch(isSongError, (val) => {
  if (!val)
    return
  if (songError.value instanceof NotFoundError)
    router.replace({ path: '/404', query: { errorMessage: songError.value?.message } })
})

function handlePlay() {
  if (musicInfo.value) {
    const song = buildPlaylistItem(musicInfo.value, albumInfo.value!)
    const wasCurrent = player.currentSong?.songId === song.songId
    player.insertNextAndPlay(song)
    toast.success(wasCurrent ? t('SongListPlaybackDialog.current_song_restarted') : t('SongListPlaybackDialog.playing_next'))
  }
}

function handleAddToQueue() {
  if (musicInfo.value && albumInfo.value)
    queueAddDialog.value?.add(currentPlaylistSong.value ?? buildPlaylistItem(musicInfo.value, albumInfo.value))
}

const { hasPrev, hasNext, goPrevMusic, goNextMusic } = useSongDetailNavigation(musicId, albumInfo, playlistDetail, detailPlaylistId)

const musicCoverUrl = computed(() =>
  albumInfo.value ? getCoverUrl(albumInfo.value.platforms, '512px', albumInfo.value.coverUrl) : '',
)

const musicPagePath = computed(() => {
  if (isPlaylistContext.value && detailPlaylistId.value && musicId.value)
    return `/playlist/${detailPlaylistId.value}/music/${musicId.value}`
  if (albumId.value && musicId.value)
    return `/album/${albumId.value}/music/${musicId.value}`
  return null
})

usePageSeo({
  title: computed(() => musicInfo.value?.name ?? null),
  description: computed(() => {
    const song = musicInfo.value
    const album = albumInfo.value
    if (!song)
      return null
    const parts = [song.description]
    if (album)
      parts.push(t('Music.from_the_album', { p0: album.name }))
    return parts.filter(Boolean).join('，') || null
  }),
  path: musicPagePath,
  image: musicCoverUrl,
})

watch([musicInfo, albumInfo], ([song, album]) => {
  if (song && album) {
    store.setBackground(getCoverUrl(album.platforms, '128px', album.coverUrl))
  }
}, { immediate: true })

const activeTab = ref<'info' | 'artists' | 'contributions' | 'comments'>('info')

watch(musicId, () => {
  activeTab.value = 'info'
})

const commentPostId = computed(() => musicInfo.value ? `hoyomix:song:${musicInfo.value.id}` : null)

watch([commentPostId, () => route.query.commentPostId], ([postId, targetPostId]) => {
  if (postId && targetPostId === postId)
    activeTab.value = 'comments'
}, { immediate: true })
const commentUserId = computed(() => auth.user?.id ?? null)
const commentPage = ref(1)
const { data: commentThreads } = useCommentThreadsQuery(commentPostId, commentUserId, commentPage)
const commentCount = computed(() => commentThreads.value?.commentCount ?? commentThreads.value?.pagination.total ?? 0)
const commentSection = ref<HTMLElement | null>(null)

async function scrollToComments() {
  activeTab.value = 'comments'
  await nextTick()
  commentSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const showSelectPlaylistDialog = ref(false)
const playlistSongs = computed(() => musicInfo.value
  ? [{ songId: musicInfo.value.id, songName: musicInfo.value.name }]
  : [])

function addSongToUserPlaylist() {
  if (!auth.requireLogin())
    return
  showSelectPlaylistDialog.value = true
}

const productCode = computed(() => getProductCode(albumInfo.value?.productName ?? ''))
const { pendingRequest } = usePendingEditRequest('song', musicId)
</script>

<template>
  <AsyncFade :animate-height="false">
    <PageLoading v-if="isLoading || isPlaylistLoading" />

    <div v-else-if="isPlaylistError" class="py-20 text-center text-red-400" role="alert">
      {{ t('Music.failed_to_load_playlist') }}<AppButton class="ml-2" @click="refetchPlaylist()">
        {{ t('App.retry') }}
      </AppButton>
    </div>

    <div v-else-if="isAlbumError" class="flex items-center justify-center py-20 text-red-400">
      {{ t('ArtistListByType.unable_to_load_refresh_to_try_again') }}
    </div>

    <div v-else-if="albumInfo && musicInfo" class="music-page detail-page">
      <div v-page-enter="0" class="detail-header">
        <div class="detail-cover rounded-2xl shrink-0 shadow-md overflow-hidden">
          <CoverImage :src="getCoverUrl(albumInfo.platforms, '256px', albumInfo.coverUrl)" :preview-src="getCoverUrl(albumInfo.platforms, '800px', albumInfo.coverUrl)" :alt="albumInfo.name" />
        </div>
        <div class="min-w-0">
          <div class="detail-title font-bold break-words" :title="musicInfo.name">
            {{ musicInfo.name }}
          </div>
          <p v-if="musicInfo.description" class="mt-1 text-sm text-gray-500 dark:text-gray-400 break-words">
            {{ musicInfo.description }}
          </p>
          <div class="detail-meta mt-1 flex items-center flex-wrap text-sm">
            <RouterLink
              :to="{ name: 'ProductInfo', params: { name: albumInfo.productName } }"
              class="flex items-center hover:bg-gray-500/20 px-2 py-1 rounded-lg transition-colors"
            >
              <LazyImg class="size-5 rounded-full" :src="getProductIconUrl(albumInfo.productName, '48px')" />
              <span class="ml-2">{{ albumInfo.productName }}</span>
            </RouterLink>
            <span class="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400" :aria-label="t('SongList.duration')">
              <LucideClock class="size-4 shrink-0" aria-hidden="true" />
              {{ formatDuration(musicInfo.duration) }}
            </span>
          </div>
        </div>
        <div class="detail-actions">
          <MusicActions
            :music-info="musicInfo"
            :is-playlist-context="isPlaylistContext"
            :prev-disabled="!hasPrev"
            :next-disabled="!hasNext"
            :can-edit-region="productCode === 'genshin'"
            :has-pending-edit-request="!!pendingRequest"
            :comment-count="commentCount"
            @play="handlePlay"
            @add-to-queue="handleAddToQueue"
            @prev="goPrevMusic"
            @next="goNextMusic"
            @add-to-playlist="addSongToUserPlaylist"
            @my-requests="editDialogs?.open('requests')"
            @edit-info="editDialogs?.open('info')"
            @edit-credits="editDialogs?.open('credits')"
            @edit-song-tags="editDialogs?.open('tags')"
            @edit-region="editDialogs?.open('region')"
            @edit-video="editDialogs?.open('video')"
            @show-comments="scrollToComments"
          />
        </div>
      </div>

      <div class="detail-tabs">
        <SegmentSwitch
          v-model="activeTab"
          :options="[{ key: 'info', label: t('Music.details') }, { key: 'artists', label: t('MusicActions.credits') }, { key: 'contributions', label: t('Music.contributions') }, { key: 'comments', label: t('AlbumActions.comments', { p0: commentCount }) }]"
          block
          :aria-label="t('Music.song_content')"
        />
      </div>

      <div class="detail-content">
        <div v-show="activeTab === 'info' || activeTab === 'comments'" class="detail-desktop-visible min-w-0">
          <div v-show="activeTab === 'info'" class="detail-desktop-visible">
            <section v-page-enter="120">
              <dl class="detail-facts text-sm p-4 bg-black/5 dark:bg-white/5 rounded-xl">
                <template v-if="songInfo?.descriptionFull">
                  <dt class="text-gray-500 dark:text-gray-400">
                    {{ t('Music.description') }}
                  </dt>
                  <dd class="mb-4 text-sm">
                    <p
                      id="music-description-content"
                      class="whitespace-pre-wrap break-words"
                    >
                      {{ songInfo.descriptionFull }}
                    </p>
                  </dd>
                </template>

                <dt class="text-gray-500 dark:text-gray-400">
                  {{ t('Music.album') }}
                </dt>
                <dd class="min-w-0 break-words">
                  <RouterLink :to="{ name: 'AlbumInfo', params: { id: albumInfo.id } }" class="text-blue-500 hover:text-blue-600">
                    {{ albumInfo.name }}
                  </RouterLink>
                </dd>
                <template v-if="showDiscName && musicInfo.disc">
                  <dt class="text-gray-500 dark:text-gray-400">
                    {{ t('Music.disc') }}
                  </dt>
                  <dd class="min-w-0 break-words">
                    {{ musicInfo.disc }}
                  </dd>
                </template>
                <template v-if="musicInfo.track">
                  <dt class="text-gray-500 dark:text-gray-400">
                    {{ t('Music.track_number') }}
                  </dt>
                  <dd>{{ musicInfo.track }}</dd>
                </template>
                <template v-if="isPlaylistContext && playlistDetail">
                  <dt class="text-gray-500 dark:text-gray-400">
                    {{ t('Music.from_playlist') }}
                  </dt>
                  <dd class="min-w-0 break-words">
                    <RouterLink :to="{ name: 'PlaylistDetail', params: { id: playlistDetail.id } }" class="text-blue-500 hover:text-blue-600">
                      {{ playlistDetail.name }}
                    </RouterLink>
                  </dd>
                </template>
              </dl>

              <!-- 间距放进动画元素，避免空标签块在恢复 overflow 后发生外边距折叠。 -->
              <AsyncFade>
                <div v-if="isSongLoading" role="status" class="flex items-center justify-center gap-2 pt-6 pb-2 text-gray-400">
                  <LucideLoader2 class="size-4 animate-spin" />{{ t('App.loading') }}
                </div>
                <p v-else-if="isSongError" class="pt-6 pb-2 text-sm text-red-400">
                  {{ t('ArtistListByType.unable_to_load_refresh_to_try_again') }}
                </p>
                <div v-else :class="{ 'pt-4': hasSongTags }">
                  <TagList
                    v-if="songInfo && hasSongTags"
                    :tags="songInfo.tags"
                    :song-tags="songInfo.songTags"
                    :maps="songInfo.maps"
                  />
                </div>
              </AsyncFade>
            </section>

            <AsyncFade>
              <div v-if="songInfo?.aiAnalysis" :key="musicId" v-page-enter="180" class="pt-4">
                <SongAnalysisCard :song-id="musicId" :analysis="songInfo.aiAnalysis" />
              </div>
            </AsyncFade>

            <section v-page-enter="240" class="mt-4">
              <MusicLyrics
                :lyric-provider="lyricProvider"
                :lyric-song-id="lyricSongId"
                :has-ncm-platform="hasNcmPlatform"
                :has-qq-platform="hasQQPlatform"
              />
            </section>
          </div>
          <div
            v-show="activeTab === 'comments'"
            ref="commentSection"
            v-page-enter="route.query.commentId ? false : 360"
            class="detail-comments detail-desktop-visible"
          >
            <CommentSection :post-id="`hoyomix:song:${musicInfo.id}`" />
          </div>
        </div>
        <div v-show="activeTab === 'artists' || activeTab === 'contributions'" class="detail-sidebar detail-sidebar-stack detail-desktop-visible min-w-0">
          <div v-show="activeTab === 'artists'" v-page-enter="120" class="detail-desktop-visible">
            <ArtistListByType :id="musicId" type="song" />
          </div>
          <div v-show="activeTab === 'contributions'" v-page-enter="240" class="detail-desktop-visible">
            <ContributionCard :id="musicId" type="song" />
          </div>
        </div>
      </div>

      <SongQueueAddDialog :key="musicId" ref="queueAddDialog" />

      <SelectPlaylistDialog
        v-model="showSelectPlaylistDialog"
        :songs="playlistSongs"
        mode="add"
      />

      <SongEditDialogs
        ref="editDialogs"
        :music-id="musicId"
        :music-info="musicInfo"
        :song-info="songInfo"
        :product-code="productCode"
        :album-id="albumInfo.id"
        :playlist-id="detailPlaylistId"
        :details-ready="!isSongLoading && !isSongError && songInfo?.id === musicId"
      />
    </div>
  </AsyncFade>
</template>
