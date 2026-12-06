<script setup lang="ts">
import type { PlaylistCollectionFields } from '@/types/core'
import { toast } from 'vue-sonner'
import { useCreatePlaylistCollection, usePlaylistCollectionsQuery } from '@/composables/queries'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { queryClient } from '@/utils/query-client'

defineProps<{ gridTemplateColumns: string }>()

const auth = useAuthStore()
const router = useRouter()
const { data, isPending, isError, refetch } = usePlaylistCollectionsQuery()
const { mutateAsync: create, isPending: creating } = useCreatePlaylistCollection()
const fields = ref<PlaylistCollectionFields>({ name: '', description: '', coverAlbumId: null })
const showCreate = ref(false)
const createDialog = computed({
  get: () => showCreate.value,
  set: (visible: boolean) => {
    if (!creating.value)
      showCreate.value = visible
  },
})

function openCreate() {
  fields.value = { name: '', description: '', coverAlbumId: null }
  showCreate.value = true
}

defineExpose({ openCreate })

async function submit() {
  const userId = auth.user?.id
  if (!userId || creating.value || !fields.value.name.trim())
    return
  try {
    const collection = await create({ ...fields.value })
    void queryClient.invalidateQueries({ queryKey: ['playlistCollections', userId] })
    if (auth.user?.id === userId) {
      showCreate.value = false
      await router.push({ name: 'PlaylistCollectionDetail', params: { id: collection.id } })
    }
  }
  catch (error) {
    if (auth.user?.id === userId)
      toast.error(error instanceof Error ? error.message : t('App.unknown_error'))
  }
}
</script>

<template>
  <section>
    <div v-if="isPending" class="flex justify-center items-center gap-2 py-12 text-gray-500" role="status">
      <LucideLoader2 class="size-4 animate-spin" />{{ t('App.loading') }}
    </div>
    <div v-else-if="isError" class="py-10 text-center" role="alert">
      {{ t('PlaylistCollection.load_failed') }}
      <AppButton variant="ghost" @click="refetch()">
        {{ t('App.retry') }}
      </AppButton>
    </div>
    <p v-else-if="!data?.length" class="py-12 text-center text-gray-500">
      {{ t('PlaylistCollection.empty_collections') }}
    </p>
    <div v-else class="grid justify-center" :style="{ gridTemplateColumns }">
      <RouterLink
        v-for="collection in data"
        :key="collection.id"
        :to="{ name: 'PlaylistCollectionDetail', params: { id: collection.id } }"
        :title="collection.name"
      >
        <div class="p-4 rounded-2xl hover:bg-gray-500/20 transition-colors">
          <div class="rounded-2xl overflow-hidden">
            <PlaylistCollectionCover :album-id="collection.coverAlbumId" />
          </div>
          <div class="h-[42px] text-ellipsis text-sm mt-2 line-clamp-2">
            {{ collection.name }}
          </div>
          <div class="text-xs text-gray-500 dark:text-gray-400">
            {{ t('PlaylistCollection.item_count', { count: collection.itemCount }, collection.itemCount) }}
          </div>
        </div>
      </RouterLink>
    </div>

    <AppDialog v-model="createDialog" :title="t('PlaylistCollection.create')" :close-on-click-overlay="false">
      <form class="px-5 py-4" @submit.prevent="submit">
        <PlaylistCollectionFields v-model="fields" :disabled="creating" />
        <div class="mt-5 flex justify-end gap-2">
          <AppButton variant="outline" :disabled="creating" @click="showCreate = false">
            {{ t('AlbumPickerDialog.cancel') }}
          </AppButton>
          <AppButton type="submit" variant="primary" :disabled="creating || !fields.name.trim()">
            {{ t('PlaylistCollection.create') }}
          </AppButton>
        </div>
      </form>
    </AppDialog>
  </section>
</template>
