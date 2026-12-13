<script setup lang="ts">
import type { SongInfo, SongListItemInfo } from '@/types/core'
import { useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'

const props = defineProps<{
  musicId: number
  musicInfo: SongListItemInfo
  songInfo?: SongInfo
  productCode: string
  albumId: number
  playlistId: string | null
  detailsReady: boolean
}>()

const auth = useAuthStore()
const queryClient = useQueryClient()
const { musicId, albumId, playlistId } = toRefs(props)
const showEditRegionDialog = ref(false)
const showEditVideoDialog = ref(false)
const showEditInfoDialog = ref(false)
const showEditCreditsDialog = ref(false)
const showEditSongTagsDialog = ref(false)
const showMyRequestsDialog = ref(false)
const requestPage = ref(1)
const requestParams = computed(() => ({ resourceType: 'song' as const, resourceId: musicId.value, page: requestPage.value, limit: 10 }))
function openMyRequests() {
  if (!auth.requireLogin())
    return
  requestPage.value = 1
  showMyRequestsDialog.value = true
}
watch(() => [musicId.value, auth.user?.id], () => {
  showMyRequestsDialog.value = false
  showEditInfoDialog.value = false
  showEditCreditsDialog.value = false
  showEditSongTagsDialog.value = false
  showEditRegionDialog.value = false
  showEditVideoDialog.value = false
  requestPage.value = 1
}, { flush: 'sync' })

const dialogs = {
  info: showEditInfoDialog,
  credits: showEditCreditsDialog,
  tags: showEditSongTagsDialog,
  region: showEditRegionDialog,
  video: showEditVideoDialog,
}

function open(dialog: keyof typeof dialogs | 'requests') {
  if (dialog === 'requests')
    return openMyRequests()
  if (!auth.requireLogin())
    return
  if (['info', 'tags', 'video'].includes(dialog) && !props.detailsReady) {
    toast.error(t('Music.song_details_are_still_loading_please_try_again_shortly'))
    return
  }
  dialogs[dialog].value = true
}

function refreshSongInfo() {
  for (const key of ['songTags', 'songTag', 'songTagSongs', 'searchPage', 'search', 'creditInfo', 'artistInfo', 'editRequests', 'editRequestDetail'])
    queryClient.invalidateQueries({ queryKey: [key] })
  queryClient.invalidateQueries({ queryKey: ['songInfo', musicId.value] })
  queryClient.invalidateQueries({ queryKey: ['albumInfo', albumId.value] })
  if (playlistId.value)
    queryClient.invalidateQueries({ queryKey: ['playlistDetail', playlistId.value] })
  queryClient.invalidateQueries({ queryKey: ['contributions', 'song', musicId.value] })
}

defineExpose({ open })
</script>

<template>
  <AppDialog v-model="showMyRequestsDialog" :title="t('MusicActions.my_requests')" size="md">
    <div class="p-4 sm:p-6 max-h-[65vh] overflow-y-auto overscroll-contain">
      <EditRequestList v-if="showMyRequestsDialog" :params="requestParams" @page="requestPage = $event" />
    </div>
  </AppDialog>

  <SongInfoEditDialog
    v-model="showEditInfoDialog"
    :song-id="musicId"
    :name="musicInfo?.name ?? ''"
    :description="musicInfo?.description ?? ''"
    :description-full="detailsReady ? songInfo?.descriptionFull : undefined"
    @success="refreshSongInfo"
  />

  <SongRegionEditDialog
    v-model="showEditRegionDialog"
    :song-id="musicId"
    :game="productCode"
    :maps="songInfo?.maps ?? []"
    @success="refreshSongInfo"
  />

  <SongCreditsEditDialog
    v-model="showEditCreditsDialog"
    :song-id="musicId"
    @success="refreshSongInfo"
  />
  <SongTagEditDialog
    v-model="showEditSongTagsDialog"
    :song-id="musicId"
    :song-tags="songInfo?.songTags ?? []"
    @success="refreshSongInfo"
  />

  <SongVideoEditDialog
    v-model="showEditVideoDialog"
    :game="productCode"
    :song-id="musicId"
    :tags="songInfo?.tags ?? []"
    @success="refreshSongInfo"
  />
</template>
