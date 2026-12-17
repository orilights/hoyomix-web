<script setup lang="ts">
import type { SongListGroup } from '@/types/song-list'
import { toast } from 'vue-sonner'
import { useAlbumInfoQuery, useCommentThreadsQuery } from '@/composables/queries'
import { scrollPageToElement } from '@/composables/usePageScroll'
import { usePageSeo } from '@/composables/usePageSeo'
import { registerSongList } from '@/composables/useSongLocator'
import { useSongSelection } from '@/composables/useSongSelection'
import { asyncFadeHeightKey } from '@/constants/async-fade'
import { vPageEnter } from '@/directives/page-enter'
import { formatNumber, t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { useMainStore } from '@/store/main'
import { usePlayerStore } from '@/store/player'
import { goNeteaseClient } from '@/utils/client'
import { NotFoundError } from '@/utils/fetch'
import { buildPlaylistFromAlbum, buildPlaylistItem } from '@/utils/player-utils'
import { getCoverUrl, getProductIconUrl } from '@/utils/resources'
import { formatDuration, getPublishDate } from '@/utils/time'

provide(asyncFadeHeightKey, true)

const route = useRoute()
const router = useRouter()
const store = useMainStore()
const player = usePlayerStore()
const auth = useAuthStore()

const albumId = computed(() => Number(route.params.id as string) || null)

const { data: albumInfo, isLoading, isError, error } = useAlbumInfoQuery(albumId)
const commentPostId = computed(() => albumInfo.value ? `hoyomix:album:${albumInfo.value.id}` : null)
const commentUserId = computed(() => auth.user?.id ?? null)
const commentPage = ref(1)
const { data: commentThreads } = useCommentThreadsQuery(commentPostId, commentUserId, commentPage)
const commentCount = computed(() => commentThreads.value?.commentCount ?? commentThreads.value?.pagination.total ?? 0)
const commentSection = ref<HTMLElement | null>(null)
const activeTab = ref<'songs' | 'artists' | 'info' | 'comments'>('songs')
const hasDescription = computed(() => !!albumInfo.value?.description?.trim())
const descriptionExpanded = ref(false)

async function scrollToComments() {
  activeTab.value = 'comments'
  await nextTick()
  commentSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

watch(isError, (val) => {
  if (!val)
    return
  if (error.value instanceof NotFoundError)
    router.replace({ path: '/404', query: { errorMessage: error.value?.message } })
  else
    toast.error(t('Album.failed_to_load_album_details', { p0: error.value?.message ?? t('App.unknown_error') }))
})

const discList = computed(() => {
  if (albumInfo.value) {
    return albumInfo.value.songs.reduce((disks, song) => {
      const disk = disks.find(d => d.name === song.disc)
      if (disk) {
        disk.songs.push(song)
      }
      else {
        disks.push({
          name: song.disc,
          songs: [song],
        })
      }
      return disks
    }, [] as { name: string, songs: typeof albumInfo.value.songs }[])
  }
  return []
})

const showDiscName = computed(() => {
  return discList.value.length > 1
})

const songListItems = computed(() => albumInfo.value ? buildPlaylistFromAlbum(albumInfo.value) : [])

const songGroups = computed<SongListGroup[]>(() => {
  if (!albumInfo.value || !showDiscName.value)
    return []

  return discList.value.map((disc, index) => ({
    key: `${index}-${disc.name}`,
    label: disc.name,
    songs: disc.songs.map(song => buildPlaylistItem(song, albumInfo.value!)),
  }))
})

const displayedSongs = computed(() => songGroups.value.length
  ? songGroups.value.flatMap(group => group.songs)
  : songListItems.value)

const albumCoverUrl = computed(() =>
  albumInfo.value ? getCoverUrl(albumInfo.value.platforms, '512px', albumInfo.value.coverUrl) : '',
)

usePageSeo({
  title: computed(() => albumInfo.value?.name ?? null),
  description: computed(() => albumInfo.value?.description || null),
  path: computed(() => (albumId.value ? `/album/${albumId.value}` : null)),
  image: albumCoverUrl,
})

watch(albumInfo, (val) => {
  if (val) {
    store.setBackground(getCoverUrl(val.platforms, '128px', val.coverUrl))
  }
}, { immediate: true })

const neteaseOptions = computed(() => [
  {
    label: t('MusicActions.view_details'),
    onClick: () => {
      window.open(`https://music.163.com/#/album?id=${albumInfo.value!.platforms.ncm!.id}`)
    },
  },
  {
    label: t('MusicActions.play_in_app'),
    onClick: () => {
      goNeteaseClient({
        type: 'album',
        id: albumInfo.value!.platforms.ncm!.id,
        cmd: 'play',
      })
    },
  },
])

const qqMusicOptions = computed(() => [
  {
    label: t('MusicActions.view_details'),
    onClick: () => {
      window.open(`https://y.qq.com/n/ryqq_v2/albumDetail/${albumInfo.value!.platforms.qq!.id}`)
    },
  },
])

function playAll() {
  if (!albumInfo.value)
    return
  player.replacePlaylist(buildPlaylistFromAlbum(albumInfo.value))
  toast.success(t('AlbumList.queue_replaced'))
}

const tabOptions = computed(() => [
  { key: 'songs' as const, label: t('Album.tracks') },
  { key: 'artists' as const, label: t('MusicActions.credits') },
  { key: 'info' as const, label: t('Album.album_information') },
  { key: 'comments' as const, label: t('AlbumActions.comments', { p0: commentCount.value }) },
])

const songSection = ref<HTMLElement | null>(null)

async function scrollToDisc(index: number) {
  const firstSong = discList.value[index]?.songs[0]
  if (!firstSong)
    return
  activeTab.value = 'songs'
  await nextTick()
  const row = songSection.value?.querySelector(`[data-song-id="${firstSong.id}"]`)
  const target = row?.previousElementSibling ?? row
  if (target) {
    if (!scrollPageToElement(target, 32, 'smooth'))
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

watch([commentPostId, () => route.query.commentPostId], ([postId, targetPostId]) => {
  if (postId && targetPostId === postId)
    activeTab.value = 'comments'
}, { immediate: true })

watch(albumId, () => {
  activeTab.value = 'songs'
  descriptionExpanded.value = false
})

const { showMultiSelect, selectedIds, toggleMultiSelect } = useSongSelection(albumId, () => {
  activeTab.value = 'songs'
})
const showSelectPlaylistDialog = ref(false)

const allSongIds = computed(() => albumInfo.value?.songs.map(s => s.id) ?? [])

registerSongList({
  songIds: allSongIds,
  // 定位前确保歌曲 Tab 可见
  onBeforeLocate: () => {
    activeTab.value = 'songs'
  },
})

function addAlbumToPlaylist() {
  if (!auth.requireLogin())
    return
  showSelectPlaylistDialog.value = true
}
</script>

<template>
  <AsyncFade :animate-height="false">
    <PageLoading v-if="isLoading" />

    <div v-else-if="isError" class="flex items-center justify-center py-20 text-red-400">
      {{ t('ArtistListByType.unable_to_load_refresh_to_try_again') }}
    </div>

    <div v-else-if="albumInfo" class="album-page detail-page">
      <div v-page-enter="0" class="detail-header">
        <div class="detail-cover rounded-2xl shrink-0 shadow-md overflow-hidden">
          <CoverImage :src="getCoverUrl(albumInfo.platforms, '256px', albumInfo.coverUrl)" :preview-src="getCoverUrl(albumInfo.platforms, '800px', albumInfo.coverUrl)" :alt="albumInfo.name" />
        </div>

        <div class="min-w-0">
          <div class="detail-title font-bold break-words" :title="albumInfo.name">
            {{ albumInfo.name }}
          </div>

          <div class="detail-meta mt-1 flex items-center flex-wrap text-sm">
            <RouterLink
              :to="{ name: 'ProductInfo', params: { name: albumInfo.productName } }"
              class="flex items-center hover:bg-gray-500/20 px-2 py-1 rounded-lg transition-colors"
            >
              <LazyImg class="size-5 rounded-full" :src="getProductIconUrl(albumInfo.productName, '48px')" />
              <span class="ml-2">
                {{ albumInfo.productName }}
              </span>
            </RouterLink>
            <span class="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400" :aria-label="t('Album.release_date')">
              <LucideCalendarDays class="size-4 shrink-0" aria-hidden="true" />
              {{ getPublishDate(albumInfo.publishDate) }}
            </span>
            <span class="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400" :aria-label="t('Album.song_count')">
              <LucideMusic class="size-4 shrink-0" aria-hidden="true" />
              {{ formatNumber(albumInfo.songs.length) }}
            </span>
            <span class="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400" :aria-label="t('Album.total_duration')">
              <LucideClock class="size-4 shrink-0" aria-hidden="true" />
              {{ formatDuration(albumInfo.totalDuration) }}
            </span>
          </div>
        </div>

        <div class="detail-actions">
          <AlbumActions
            :multi-select-active="showMultiSelect"
            :album-id="albumInfo.id"
            :ncm-options="albumInfo.platforms.ncm ? neteaseOptions : undefined"
            :qq-options="albumInfo.platforms.qq ? qqMusicOptions : undefined"
            :comment-count="commentCount"
            @toggle-multi-select="toggleMultiSelect"
            @play-all="playAll"
            @add-to-playlist="addAlbumToPlaylist"
            @show-comments="scrollToComments"
          />
        </div>
      </div>

      <div class="detail-tabs">
        <SegmentSwitch v-model="activeTab" :options="tabOptions" block :aria-label="t('Album.album_content')" />
      </div>

      <div class="detail-content">
        <div v-show="activeTab === 'songs' || activeTab === 'comments'" class="detail-desktop-visible min-w-0">
          <div v-show="activeTab === 'songs'" ref="songSection" v-page-enter="120" class="detail-desktop-visible">
            <nav
              v-if="showDiscName"
              class="mb-3 w-fit max-w-full"
              :aria-label="t('Album.disc_navigation')"
            >
              <div class="flex gap-2 overflow-x-auto">
                <AppButton
                  v-for="(disc, index) in discList"
                  :key="disc.name"
                  class="shrink-0"
                  :title="disc.name"
                  :aria-label="t('Album.go_to_songs', { p0: disc.name, p1: disc.songs.length }, disc.songs.length)"
                  @click="scrollToDisc(index)"
                >
                  {{ disc.name }}
                  <span class="text-gray-500 dark:text-gray-400">{{ formatNumber(disc.songs.length) }}</span>
                </AppButton>
              </div>
            </nav>
            <SongList
              v-model:selected-ids="selectedIds"
              :songs="songListItems"
              :groups="songGroups"
              :selectable="showMultiSelect"
            />
          </div>

          <div v-show="activeTab === 'comments'" ref="commentSection" v-page-enter="route.query.commentId ? false : 240" class="detail-comments detail-desktop-visible">
            <CommentSection :post-id="`hoyomix:album:${albumInfo.id}`" />
          </div>
        </div>

        <div v-show="activeTab === 'artists' || activeTab === 'info'" class="detail-sidebar detail-sidebar-stack detail-desktop-visible min-w-0">
          <div v-if="hasDescription || albumInfo.tags.length" v-show="activeTab === 'info'" v-page-enter="120" class="detail-desktop-visible">
            <div v-if="hasDescription" class="album-description text-sm bg-black/5 dark:bg-white/5 rounded-xl p-4">
              <p
                id="album-description-content"
                class="whitespace-pre-wrap break-words"
                :class="{ 'detail-description-collapsed': !descriptionExpanded }"
              >
                {{ albumInfo.description }}
              </p>
              <button
                type="button"
                class="mt-2 text-blue-500 hover:text-blue-600 cursor-pointer"
                :aria-expanded="descriptionExpanded"
                aria-controls="album-description-content"
                @click="descriptionExpanded = !descriptionExpanded"
              >
                {{ descriptionExpanded ? t('Album.collapse_description') : t('Album.expand_description') }}
              </button>
            </div>
            <div v-if="albumInfo.tags.length" :class="{ 'mt-4': hasDescription }">
              <TagList :tags="albumInfo.tags" :album-id="albumInfo.id" />
            </div>
          </div>

          <div v-show="activeTab === 'artists'" v-page-enter="240" class="detail-desktop-visible">
            <ArtistListByType :id="albumInfo.id" type="album" />
          </div>

          <div v-show="activeTab === 'info'" v-page-enter="360" class="detail-desktop-visible">
            <ContributionCard :id="albumInfo.id" type="album" />
          </div>
        </div>
      </div>

      <SongSelectionBar
        v-if="showMultiSelect"
        v-model:selected-ids="selectedIds"
        :songs="displayedSongs"
        :initial-cover-album-id="albumInfo.id"
      />
      <SelectPlaylistDialog
        v-model="showSelectPlaylistDialog"
        :songs="songListItems"
        :initial-cover-album-id="albumInfo?.id"
        mode="add"
      />
    </div>
  </AsyncFade>
</template>
