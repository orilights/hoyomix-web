<script setup lang="ts">
import type { ArtistInfo, ArtistProfile } from '@/types/core'
import { toast } from 'vue-sonner'
import { useArtistProfileMutation } from '@/composables/queries'
import { usePendingEditRequest } from '@/composables/usePendingEditRequest'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'

const props = defineProps<{ artist: ArtistInfo }>()
const emit = defineEmits<{ renamed: [name: string] }>()
const visible = defineModel<boolean>({ required: true })
const auth = useAuthStore()
const { pendingRequest, checking, blocked, checkError, retryCheck, checkBeforeSubmit } = usePendingEditRequest('artist', computed(() => props.artist.id), visible)
const mutation = useArtistProfileMutation()
const nameInput = ref('')
const aliases = ref<string[]>([])
const input = ref('')
const description = ref('')
const submitting = ref(false)
const original = shallowRef<ArtistProfile>()

watch(visible, (open) => {
  if (!open)
    return
  original.value = props.artist
  nameInput.value = props.artist.name
  aliases.value = [...props.artist.displayAlias]
  description.value = props.artist.description
  input.value = ''
})

function addAlias() {
  const alias = input.value.trim()
  if (alias && !aliases.value.includes(alias))
    aliases.value.push(alias)
  input.value = ''
}

function move(index: number, offset: number) {
  const [alias] = aliases.value.splice(index, 1)
  if (alias !== undefined)
    aliases.value.splice(index + offset, 0, alias)
}

const changes = computed(() => {
  const result: Partial<ArtistProfile> = {}
  if (nameInput.value.trim() !== original.value?.name)
    result.name = nameInput.value.trim()
  const next = [...new Set([...aliases.value, input.value.trim()].filter(Boolean))]
  if (JSON.stringify(next) !== JSON.stringify(original.value?.displayAlias))
    result.displayAlias = next
  if (description.value.trim() !== original.value?.description)
    result.description = description.value.trim()
  return result
})

const canSubmit = computed(() => !submitting.value && !blocked.value && !!nameInput.value.trim() && Object.keys(changes.value).length > 0)

async function submit() {
  if (!canSubmit.value)
    return
  const { id, name } = props.artist
  const patch = changes.value
  const userId = auth.user?.id
  submitting.value = true
  try {
    if (!await checkBeforeSubmit())
      return
    const result = await mutation.mutateAsync({ id, name, changes: patch })
    if (props.artist.id !== id || auth.user?.id !== userId)
      return
    toast.success(result.directApproved ? t('Artist.updated') : t('SongCreditsEditDialog.request_submitted_for_review'))
    visible.value = false
    if (result.directApproved && patch.name)
      emit('renamed', patch.name)
  }
  catch (error) {
    if (props.artist.id !== id || auth.user?.id !== userId)
      return
    void retryCheck()
    toast.error(error instanceof Error ? error.message : t('SongCreditsEditDialog.submission_failed'))
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppDialog v-model="visible" :close-on-click-overlay="false" size="md">
    <template #title>
      {{ t('Artist.edit') }}
    </template>
    <div class="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
      <PendingEditRequestNotice :pending-request="pendingRequest" :checking="checking" :check-error="checkError" @retry="retryCheck()" />
      <fieldset :disabled="submitting" class="space-y-3 min-w-0">
        <label class="block text-sm font-medium" for="artist-name">{{ t('Artist.name') }}</label>
        <input
          id="artist-name" v-model="nameInput" required
          class="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm"
        >
        <label class="text-sm font-medium" for="artist-alias">{{ t('Artist.display_alias') }}</label>
        <div v-if="aliases.length" class="flex flex-wrap gap-2">
          <div v-for="(alias, index) in aliases" :key="alias" class="flex items-center max-w-full text-sm bg-black/5 dark:bg-white/10 rounded-lg pl-2">
            <span class="min-w-0 break-all">{{ alias }}</span>
            <button v-if="index" type="button" class="p-2 cursor-pointer" :aria-label="t('PlaylistCollection.move_up')" @click="move(index, -1)">
              <LucideChevronLeft class="size-4" />
            </button>
            <button v-if="index < aliases.length - 1" type="button" class="p-2 cursor-pointer" :aria-label="t('PlaylistCollection.move_down')" @click="move(index, 1)">
              <LucideChevronRight class="size-4" />
            </button>
            <button type="button" class="p-2 cursor-pointer" :aria-label="t('SongRegionEditDialog.remove')" @click="aliases.splice(index, 1)">
              <LucideX class="size-4" />
            </button>
          </div>
        </div>
        <div class="flex gap-2">
          <input
            id="artist-alias" v-model="input" :placeholder="t('Artist.alias_placeholder')"
            class="flex-1 min-w-0 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm"
            @keydown.enter.prevent="!$event.isComposing && addAlias()"
          >
          <AppButton type="button" :disabled="!input.trim()" :aria-label="t('Artist.add_alias')" @click="addAlias">
            <LucidePlus class="size-4" />
          </AppButton>
        </div>
        <label class="block text-sm font-medium" for="artist-description-input">{{ t('Artist.description') }}</label>
        <textarea id="artist-description-input" v-model="description" rows="6" class="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm resize-y" />
      </fieldset>
    </div>
    <template #footer>
      <div class="px-5 py-4 flex justify-end gap-2">
        <AppButton type="button" @click="visible = false">
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton>
        <AppButton type="button" variant="primary" :disabled="!canSubmit" @click="submit">
          {{ submitting ? t('SongCreditsEditDialog.submitting') : t('SongCreditsEditDialog.submit_request') }}
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>
