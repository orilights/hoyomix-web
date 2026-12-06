<script setup lang="ts">
import type { PlaylistCollectionFields as CollectionFields, PlaylistCollectionDetail, PlaylistCollectionItem } from '@/types/core'
import { toast } from 'vue-sonner'
import draggable from 'vuedraggable'
import { useDeletePlaylistCollection, usePlaylistCollectionQuery, useUpdatePlaylistCollection } from '@/composables/queries'
import { usePageSeo } from '@/composables/usePageSeo'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { useMainStore } from '@/store/main'
import { HttpMutationError, NotFoundError } from '@/utils/fetch'
import { queryClient } from '@/utils/query-client'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const listRoute = { name: 'Playlists', query: { tab: 'collections' } }
const id = computed(() => String(route.params.id ?? ''))
const userId = computed(() => auth.user?.id)
const { data, error, isPending, isError, isFetchedAfterMount, isFetching, refetch } = usePlaylistCollectionQuery(id)
const { mutateAsync: update, isPending: saving } = useUpdatePlaylistCollection()
const { mutateAsync: remove, isPending: deleting } = useDeletePlaylistCollection()
const fields = ref<CollectionFields>({ name: '', description: '', coverAlbumId: null })
const draftItems = ref<PlaylistCollectionItem[]>([])
const draftVersion = ref<number | null>(null)
const editing = computed(() => draftVersion.value !== null)
const conflict = ref(false)
const showPicker = ref(false)
const showDelete = ref(false)
const dragging = ref(false)
const deleteDialog = computed({
  get: () => showDelete.value,
  set: (visible: boolean) => {
    if (!deleting.value)
      showDelete.value = visible
  },
})

usePageSeo({ title: () => t('PlaylistCollection.mine'), path: () => route.path, noindex: true })
onMounted(() => useMainStore().setBackground())

function resetEditor() {
  draftVersion.value = null
  draftItems.value = []
  fields.value = { name: '', description: '', coverAlbumId: null }
  conflict.value = false
  showPicker.value = false
  dragging.value = false
}

watch([userId, id], () => {
  resetEditor()
  showDelete.value = false
}, { flush: 'sync' })

watch(data, (collection) => {
  if (!collection || !editing.value)
    return
  const currentItems = new Map(collection.items.map(item => [item.playlistId, item]))
  draftItems.value = draftItems.value.map(item => currentItems.get(item.playlistId) ?? item)
})

function startEditing(collection: PlaylistCollectionDetail) {
  const { name, description, coverAlbumId, version, items } = collection
  fields.value = { name, description, coverAlbumId }
  draftItems.value = [...items]
  draftVersion.value = version
  conflict.value = false
}

function openPicker(collection: PlaylistCollectionDetail) {
  startEditing(collection)
  showPicker.value = true
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= draftItems.value.length)
    return
  const [item] = draftItems.value.splice(index, 1)
  if (item)
    draftItems.value.splice(target, 0, item)
}

function addItems(items: PlaylistCollectionItem[]) {
  if (draftItems.value.length + items.length > 999) {
    toast.error(t('PlaylistCollection.too_many'))
    return
  }
  draftItems.value.push(...items)
}

async function reloadEditor() {
  const owner = userId.value
  const collectionId = id.value
  const result = await refetch()
  if (owner !== userId.value || collectionId !== id.value || !editing.value)
    return
  if (result.isSuccess)
    startEditing(result.data)
  else
    toast.error(t('PlaylistCollection.load_failed'))
}

async function save() {
  const version = draftVersion.value
  const owner = userId.value
  const collectionId = id.value
  if (!owner || version === null || saving.value || conflict.value || dragging.value || !fields.value.name.trim())
    return
  try {
    const collection = await update({
      id: collectionId,
      data: { ...fields.value, version, playlistIds: draftItems.value.map(item => item.playlistId) },
    })
    void queryClient.invalidateQueries({ queryKey: ['playlistCollections', owner] })
    if (owner === userId.value && collectionId === id.value) {
      const queryKey = ['playlistCollection', owner, collectionId]
      await queryClient.cancelQueries({ queryKey })
      if (owner === userId.value && collectionId === id.value) {
        queryClient.setQueryData(queryKey, collection)
        resetEditor()
        toast.success(t('PlaylistCollection.saved'))
      }
    }
  }
  catch (error) {
    if (owner !== userId.value || collectionId !== id.value)
      return
    if (error instanceof HttpMutationError && error.status === 409)
      conflict.value = true
    else
      toast.error(error instanceof Error ? error.message : t('App.unknown_error'))
  }
}

async function confirmDelete() {
  const owner = userId.value
  const collectionId = id.value
  if (!owner || deleting.value)
    return
  try {
    await remove(collectionId)
    void queryClient.invalidateQueries({ queryKey: ['playlistCollections', owner] })
    if (owner === userId.value && collectionId === id.value) {
      showDelete.value = false
      await router.replace(listRoute)
      toast.success(t('PlaylistCollection.deleted'))
    }
    queryClient.removeQueries({ queryKey: ['playlistCollection', owner, collectionId], exact: true })
  }
  catch (error) {
    if (owner === userId.value && collectionId === id.value)
      toast.error(error instanceof Error ? error.message : t('App.unknown_error'))
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <RouterLink :to="listRoute" class="mb-4 inline-flex items-center gap-1 text-sm hover:underline">
      <LucideChevronLeft class="size-4" />{{ t('PlaylistCollection.mine') }}
    </RouterLink>

    <PageLoading v-if="auth.isPending" />
    <div v-else-if="!auth.isLoggedIn" class="py-12 text-center">
      <AppButton variant="primary" @click="auth.requireLogin()">
        {{ t('auth.please_sign_in_first') }}
      </AppButton>
    </div>

    <form v-else-if="editing" class="grid gap-5" @submit.prevent="save">
      <PageHeader :title="t('PlaylistCollection.edit')" />
      <PlaylistCollectionFields v-model="fields" :disabled="saving || isFetching && conflict" />
      <div class="flex justify-end">
        <AppButton variant="outline" :disabled="saving || dragging || isFetching && conflict" @click="showPicker = true">
          <LucidePlus class="size-4" />{{ t('PlaylistCollection.add_playlists') }}
        </AppButton>
      </div>
      <p v-if="!draftItems.length" class="py-6 text-center text-gray-500">
        {{ t('PlaylistCollection.empty_items') }}
      </p>
      <draggable
        v-model="draftItems" tag="ul" item-key="playlistId" handle=".playlist-drag"
        :disabled="saving || isFetching && conflict" :animation="150" class="space-y-2"
        @start="dragging = true" @end="dragging = false"
      >
        <template #item="{ element, index }">
          <li class="flex min-w-0 items-center gap-1.5 rounded-xl bg-gray-500/10 p-2 sm:gap-3">
            <span class="playlist-drag cursor-grab touch-none p-1 text-gray-500" aria-hidden="true">
              <LucideGripVertical class="size-4" />
            </span>
            <PlaylistCollectionCover :album-id="element.status === 'available' ? element.playlist.coverAlbumId : null" class="w-8 sm:w-10" />
            <span class="min-w-0 flex-1 truncate text-sm" :class="{ 'text-gray-500': element.status === 'unavailable' }">
              {{ element.status === 'available' ? element.playlist.name : t('PlaylistCollection.unavailable') }}
            </span>
            <AppButton
              icon-only size="sm" variant="ghost" :aria-label="t('PlaylistCollection.move_up')" :title="t('PlaylistCollection.move_up')"
              :disabled="saving || dragging || index === 0 || isFetching && conflict" @click="move(index, -1)"
            >
              <LucideChevronUp class="size-4" />
            </AppButton>
            <AppButton
              icon-only size="sm" variant="ghost" :aria-label="t('PlaylistCollection.move_down')" :title="t('PlaylistCollection.move_down')"
              :disabled="saving || dragging || index === draftItems.length - 1 || isFetching && conflict" @click="move(index, 1)"
            >
              <LucideChevronDown class="size-4" />
            </AppButton>
            <AppButton
              icon-only size="sm" variant="ghost" :aria-label="t('PlaylistCollection.remove_item')" :title="t('PlaylistCollection.remove_item')"
              :disabled="saving || dragging || isFetching && conflict" @click="draftItems.splice(index, 1)"
            >
              <LucideX class="size-4" />
            </AppButton>
          </li>
        </template>
      </draggable>
      <div v-if="conflict" class="rounded-lg bg-amber-500/10 p-3 text-sm" role="alert">
        <p>{{ t('PlaylistCollection.conflict') }}</p>
        <AppButton variant="outline" size="sm" class="mt-2" :disabled="isFetching || dragging" @click="reloadEditor">
          {{ t('PlaylistCollection.discard_and_reload') }}
        </AppButton>
      </div>
      <div class="flex justify-end gap-2">
        <AppButton variant="outline" :disabled="saving || dragging" @click="resetEditor">
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton>
        <AppButton type="submit" variant="primary" :disabled="saving || conflict || dragging || !fields.name.trim()">
          {{ t('PlaylistCollection.save') }}
        </AppButton>
      </div>
      <PlaylistCollectionPicker
        v-model="showPicker"
        :included-ids="draftItems.map(item => item.playlistId)"
        @add="addItems"
      />
    </form>

    <PageLoading v-else-if="isPending || !isFetchedAfterMount && isFetching" />
    <div v-else-if="isError" class="py-12 text-center" role="alert">
      {{ error instanceof NotFoundError ? t('PlaylistCollection.not_found') : t('PlaylistCollection.load_failed') }}
      <AppButton v-if="!(error instanceof NotFoundError)" variant="ghost" @click="refetch()">
        {{ t('App.retry') }}
      </AppButton>
    </div>
    <template v-else-if="data">
      <div class="mb-5 flex flex-wrap items-center gap-4">
        <PlaylistCollectionCover :album-id="data.coverAlbumId" class="w-24 sm:w-32" />
        <div class="min-w-0 flex-1">
          <h1 class="break-words text-2xl font-bold">
            {{ data.name }}
          </h1>
          <p v-if="data.description" class="mt-2 whitespace-pre-wrap break-words text-sm">
            {{ data.description }}
          </p>
          <p class="mt-2 text-sm text-gray-500">
            {{ t('PlaylistCollection.item_count', { count: data.itemCount }, data.itemCount) }}
          </p>
        </div>
      </div>
      <div class="mb-4 flex flex-wrap gap-2">
        <AppButton variant="primary" @click="openPicker(data)">
          <LucidePlus class="size-4" />{{ t('PlaylistCollection.add_playlists') }}
        </AppButton>
        <AppButton variant="outline" @click="startEditing(data)">
          {{ t('PlaylistCollection.edit') }}
        </AppButton>
        <AppButton variant="outline" @click="showDelete = true">
          {{ t('PlaylistCollection.delete') }}
        </AppButton>
      </div>
      <p v-if="!data.items.length" class="py-10 text-center text-gray-500">
        {{ t('PlaylistCollection.empty_items') }}
      </p>
      <ul v-else class="space-y-2">
        <li v-for="item in data.items" :key="item.playlistId">
          <RouterLink
            v-if="item.status === 'available'"
            :to="{ name: 'PlaylistDetail', params: { id: item.playlistId } }"
            class="flex items-center gap-3 rounded-xl bg-gray-500/10 p-2 hover:bg-gray-500/20"
          >
            <PlaylistCollectionCover :album-id="item.playlist.coverAlbumId" class="w-10" />
            <span class="truncate">{{ item.playlist.name }}</span>
          </RouterLink>
          <div v-else class="flex items-center gap-3 rounded-xl bg-gray-500/10 p-2 text-gray-500">
            <PlaylistCollectionCover :album-id="null" class="w-10" />
            {{ t('PlaylistCollection.unavailable') }}
          </div>
        </li>
      </ul>
      <AppDialog v-model="deleteDialog" :title="t('PlaylistCollection.delete')" :close-on-click-overlay="false">
        <p class="px-5 py-4">
          {{ t('PlaylistCollection.confirm_delete', { name: data.name }) }}
        </p>
        <template #footer>
          <div class="flex justify-end gap-2 px-5 py-3">
            <AppButton variant="outline" :disabled="deleting" @click="showDelete = false">
              {{ t('AlbumPickerDialog.cancel') }}
            </AppButton>
            <AppButton variant="danger" :disabled="deleting" @click="confirmDelete">
              {{ t('PlaylistCollection.delete') }}
            </AppButton>
          </div>
        </template>
      </AppDialog>
    </template>
  </div>
</template>
