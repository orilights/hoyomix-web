<script setup lang="ts">
import type { TagInfo } from '@/types/core'
import type { LibraryVideo, VideoTagData } from '@/types/tag'
import type { VideoLink } from '@/utils/video-links'
import { toast } from 'vue-sonner'
import { submitSongTagsEditApi } from '@/api/music'
import { usePendingSongEditRequest } from '@/composables/usePendingSongEditRequest'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { videoPatch } from '@/utils/video-links'
import { videoSourceName } from '@/utils/video-source'

const props = defineProps<{ songId: number, game: string, tags: TagInfo[] }>()
const emit = defineEmits<{ success: [] }>()
const visible = defineModel<boolean>({ required: true })
const auth = useAuthStore()
const { pendingRequest, checking, blocked, checkError, retryCheck, checkBeforeSubmit } = usePendingSongEditRequest(computed(() => props.songId), visible)
const original = ref<VideoLink[]>([])
const draft = ref<VideoLink[]>([])
const target = ref<{ video?: VideoLink, index?: number }>()
const deleting = ref<VideoLink>()
const sourceTitles = ref(new Map<string, string>())
const submitting = ref(false)
const used = computed(() => new Set(draft.value.flatMap(v => v.sources.map(s => s.link))))
const patch = computed(() => videoPatch(original.value, draft.value))
const changed = computed(() => !!(patch.value.add?.length || patch.value.remove?.length))
const error = computed(() => {
  const titles = draft.value.map(v => v.title.trim())
  if (titles.includes(''))
    return t('SongVideoEditDialog.enter_a_video_title')
  if (new Set(titles).size !== titles.length)
    return t('SongVideoEditDialog.duplicate')
  if (draft.value.some(v => !v.sources.length))
    return t('SongVideoEditDialog.required')
  if (used.value.size !== draft.value.reduce((n, v) => n + v.sources.length, 0))
    return t('SongVideoEditDialog.duplicate_source')
  return ''
})

watch(visible, (open) => {
  deleting.value = undefined
  target.value = undefined
  original.value = open
    ? props.tags.filter(tag => tag.tagType === 'video').map(tag => ({
        title: tag.tagName,
        sources: (tag.tagData as VideoTagData | undefined)?.sources ?? [],
      }))
    : []
  sourceTitles.value = new Map(original.value.flatMap(v => v.sources.map(s => [s.link, v.title] as const)))
  draft.value = original.value.map(v => ({ title: v.title, sources: [...v.sources] }))
}, { flush: 'sync' })

function selectVideos(items: LibraryVideo[]) {
  if (!target.value || !items.length || items.some(item => used.value.has(item.link)))
    return
  const { video, index } = target.value
  if ((!video || index !== undefined) && items.length !== 1)
    return
  const sources = items.map(({ source, link, id, coverUrl, duration, title }) => {
    sourceTitles.value.set(link, title)
    return { source, link, id, coverUrl, duration }
  })
  if (!video)
    draft.value.push({ title: items[0]!.title, sources })
  else if (index === undefined)
    video.sources.push(...sources)
  else
    video.sources[index] = sources[0]!
  target.value = undefined
}

function removeVideo() {
  draft.value = draft.value.filter(v => v !== deleting.value)
  deleting.value = undefined
}

async function submit() {
  if (!changed.value || error.value || submitting.value || blocked.value)
    return
  const songId = props.songId
  const userId = auth.user?.id
  const changes = patch.value
  submitting.value = true
  try {
    if (!await checkBeforeSubmit())
      return
    const result = await submitSongTagsEditApi(songId, changes)
    if (props.songId !== songId || auth.user?.id !== userId)
      return
    toast.success(result.directApproved ? t('SongVideoEditDialog.video_links_updated') : t('SongCreditsEditDialog.request_submitted_for_review'))
    visible.value = false
    emit('success')
  }
  catch (e) {
    if (props.songId !== songId || auth.user?.id !== userId)
      return
    void retryCheck()
    toast.error(e instanceof Error ? e.message : t('SongCreditsEditDialog.submission_failed'))
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppDialog v-model="visible" :close-on-click-overlay="false" size="lg" :title="t('SongVideoEditDialog.edit_video_links')">
    <div class="p-4 space-y-3 max-h-[min(65vh,calc(100dvh-11rem))] overflow-y-auto overscroll-contain">
      <PendingEditRequestNotice :pending-request="pendingRequest" :checking="checking" :check-error="checkError" @retry="retryCheck()" />
      <p class="px-3 py-2 rounded-lg bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 text-xs leading-relaxed">
        {{ t('SongVideoEditDialog.source_hint') }}
      </p>
      <fieldset :disabled="blocked || submitting" class="space-y-3 min-w-0">
        <section v-for="(video, i) in draft" :key="i" class="rounded-xl border border-gray-500/20 p-3 space-y-3">
          <div class="flex items-center gap-2">
            <input v-model="video.title" class="flex-1 min-w-0 bg-gray-500/10 rounded-lg px-3 py-2 text-sm" :aria-label="t('SongVideoEditDialog.video_title')" :placeholder="t('SongVideoEditDialog.enter_video_title')">
            <AppButton variant="danger" icon-only :aria-label="t('SongVideoEditDialog.delete')" @click="deleting = video">
              <LucideTrash2 class="size-4" />
            </AppButton>
          </div>
          <div v-for="(s, j) in video.sources" :key="s.link + j" class="flex flex-wrap items-center gap-2 text-sm">
            <a :href="s.link" target="_blank" rel="noopener noreferrer" class="flex flex-1 min-w-32 gap-2 items-center hover:text-blue-500">
              <LazyImg v-if="s.coverUrl" :src="s.coverUrl" referrerpolicy="no-referrer" alt="" class="w-16 aspect-video rounded-md" />
              <span class="min-w-0">
                <span class="flex items-center gap-1">{{ videoSourceName(s.source) }} <span class="truncate text-xs opacity-65">{{ s.id }}</span> <LucideExternalLink class="size-3" /></span>
                <span class="block truncate text-xs opacity-65" :title="sourceTitles.get(s.link)">{{ sourceTitles.get(s.link) || s.id }}</span>
              </span>
            </a>
            <div class="flex gap-1 ml-auto">
              <AppButton size="sm" @click="target = { video, index: j }">
                {{ t('SongVideoEditDialog.replace') }}
              </AppButton>
              <AppButton size="sm" variant="ghost" :disabled="video.sources.length === 1" @click="video.sources.splice(j, 1)">
                {{ t('SongRegionEditDialog.remove') }}
              </AppButton>
            </div>
          </div>
          <AppButton size="sm" variant="ghost" @click="target = { video }">
            <LucidePlus class="size-4" />{{ t('SongVideoEditDialog.add_source') }}
          </AppButton>
        </section>
        <AppButton class="w-full" @click="target = {}">
          <LucidePlus class="size-4" />{{ t('SongVideoEditDialog.link') }}
        </AppButton>
      </fieldset>
      <p v-if="error" role="alert" class="text-sm text-red-500">
        {{ error }}
      </p>
    </div>
    <template #footer>
      <div class="px-5 py-3 flex justify-end gap-2">
        <AppButton @click="visible = false">
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton>
        <AppButton variant="primary" :disabled="!changed || !!error || submitting || blocked" @click="submit">
          {{ submitting ? t('SongCreditsEditDialog.submitting') : t('SongCreditsEditDialog.submit_request') }}
        </AppButton>
      </div>
    </template>
  </AppDialog>
  <SongVideoPicker
    v-if="target"
    :game="game"
    :used="used"
    :multiple="!!target.video && target.index === undefined"
    @close="target = undefined"
    @select="selectVideos"
  />
  <AppDialog :model-value="!!deleting" :title="t('SongVideoEditDialog.delete_link')" @update:model-value="deleting = undefined">
    <p class="p-5 break-words">
      {{ deleting?.title }}
    </p>
    <template #footer>
      <div class="px-5 py-3 flex justify-end gap-2">
        <AppButton @click="deleting = undefined">
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton>
        <AppButton variant="danger" @click="removeVideo">
          {{ t('SongVideoEditDialog.delete') }}
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>
