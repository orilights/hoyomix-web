<script setup lang="ts">
import type { PlaylistCollectionFields } from '@/types/core'
import { t } from '@/i18n'

defineProps<{ disabled?: boolean }>()
const fields = defineModel<PlaylistCollectionFields>({ required: true })
const showCoverPicker = ref(false)
const selectedCover = computed(() => fields.value.coverAlbumId === null ? [] : [fields.value.coverAlbumId])
</script>

<template>
  <fieldset :disabled="disabled" class="grid gap-4 min-w-0">
    <div class="flex items-center gap-3">
      <PlaylistCollectionCover :album-id="fields.coverAlbumId" class="w-16" />
      <AppButton variant="outline" @click="showCoverPicker = true">
        {{ t('PlaylistCollection.choose_cover') }}
      </AppButton>
    </div>
    <label class="grid gap-1.5 text-sm">
      {{ t('PlaylistCollection.name') }}
      <input
        v-model="fields.name" required maxlength="30"
        class="w-full rounded-lg border border-gray-500/25 bg-transparent px-3 py-2"
      >
    </label>
    <label class="grid gap-1.5 text-sm">
      {{ t('PlaylistCollection.description') }}
      <textarea
        v-model="fields.description" maxlength="500" rows="3"
        class="w-full rounded-lg border border-gray-500/25 bg-transparent px-3 py-2"
      />
    </label>
  </fieldset>
  <AlbumPickerDialog
    v-model="showCoverPicker"
    :selected-ids="selectedCover"
    :title="t('PlaylistCollection.choose_cover')"
    single
    @update:selected-ids="fields.coverAlbumId = $event[0] ?? null"
  />
</template>
