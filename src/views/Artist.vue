<script setup lang="ts">
import type { ArtistInfo } from '@/types/core'
import { useResizeObserver } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { useArtistInfoQuery, useArtistNameByAliasQuery } from '@/composables/queries'
import { usePageSeo } from '@/composables/usePageSeo'
import { formatNumber, t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { useMainStore } from '@/store/main'
import { NotFoundError } from '@/utils/fetch'
import { getProductIconUrl, getProductName } from '@/utils/resources'

const auth = useAuthStore()
const editing = ref(false)
const descriptionElement = ref<HTMLElement>()
const expanded = ref(false)
const overflowing = ref(false)
function measureDescription() {
  const el = descriptionElement.value
  if (!el)
    return
  const collapsedHeight = 4 * Number.parseFloat(getComputedStyle(el).lineHeight)
  overflowing.value = el.scrollHeight > collapsedHeight + 1
}
useResizeObserver(descriptionElement, measureDescription)

const route = useRoute()
const router = useRouter()
const store = useMainStore()

const { albumList } = storeToRefs(store)

const artistName = computed(() => route.params.name as string || null)

const { data: artistInfo, isLoading, isError, error } = useArtistInfoQuery(artistName)

const artistAlias = computed(() => isError.value && error.value instanceof NotFoundError ? artistName.value : null)
const { data: aliasMatch, isLoading: isAliasLoading, error: aliasError } = useArtistNameByAliasQuery(artistAlias)
const isResolvingAlias = computed(() => !!artistAlias.value && !aliasError.value)

function replaceArtistName(name: string) {
  router.replace({ name: 'ArtistInfo', params: { name }, query: route.query, hash: route.hash })
}

watch([error, aliasMatch, aliasError], ([infoError, match, resolveError]) => {
  if (!isError.value)
    return
  if (!(infoError instanceof NotFoundError)) {
    toast.error(t('Artist.failed_to_load_artist_details', { p0: infoError?.message ?? t('App.unknown_error') }))
    return
  }
  if (match && match.name !== artistName.value) {
    replaceArtistName(match.name)
  }
  else if (resolveError instanceof NotFoundError || match) {
    router.replace({ path: '/404', query: { errorMessage: infoError.message } })
  }
  else if (resolveError) {
    toast.error(t('Artist.failed_to_look_up_artist_aliases', { p0: resolveError.message }))
  }
}, { immediate: true })

const albumsFiltered = computed(() => {
  if (artistInfo.value) {
    return albumList.value.filter(album => (artistInfo.value as ArtistInfo).albums.find(i => i.id === album.id))
  }
  return []
})

const artistInfoResolved = computed(() => artistInfo.value as ArtistInfo | undefined)

const artistProducts = computed(() => store.sortProductKeys(artistInfo.value?.products ?? []))

usePageSeo({
  title: artistName,
  description: computed(() => {
    const info = artistInfoResolved.value
    if (!info)
      return null
    const products = artistProducts.value.map(p => getProductName(p)).join('、')
    return t('Artist.contributed_to_the_music_of', { p0: info.name, p1: info.isFormerHoyomix ? t('Artist.former_hoyomix_member') : info.isHoyomix ? t('Artist.hoyomix_team_member') : '', p2: products })
  }),
  path: computed(() => (artistName.value ? `/artist/${artistName.value}` : null)),
})

const selectedRole = ref<string | null>(null)
const selectedProduct = ref<string | null>(null)
const selectedYear = ref<number | null>(null)

const availableYears = computed(() => {
  const set = new Set<number>()
  for (const album of albumsFiltered.value) {
    set.add(new Date(album.publishDate).getFullYear())
  }
  return [...set].sort((a, b) => b - a)
})

const albumsFilteredByYear = computed(() => {
  if (selectedYear.value === null)
    return albumsFiltered.value
  return albumsFiltered.value.filter(
    a => new Date(a.publishDate).getFullYear() === selectedYear.value,
  )
})

const productSongCount = computed(() => {
  if (!artistInfoResolved.value)
    return new Map<string, number>()
  const map = new Map<string, number>()
  for (const song of artistInfoResolved.value.songs) {
    map.set(song.productName, (map.get(song.productName) ?? 0) + 1)
  }
  return map
})

const allRoles = computed(() => {
  if (!artistInfoResolved.value)
    return []
  const songs = selectedProduct.value
    ? artistInfoResolved.value.songs.filter(s => s.productName === selectedProduct.value)
    : artistInfoResolved.value.songs
  const map = new Map<string, number>()
  for (const song of songs) {
    for (const role of song.roles) {
      map.set(role, (map.get(role) ?? 0) + 1)
    }
  }
  return Array.from(map.entries(), ([role, count]) => ({ role, count }))
    .sort((a, b) => b.count - a.count)
})

watch(() => artistInfo.value?.description, () => {
  expanded.value = false
  nextTick(measureDescription)
}, { flush: 'post' })

watch(artistName, () => {
  editing.value = false
  expanded.value = false
  overflowing.value = false
  selectedRole.value = null
  selectedProduct.value = null
  selectedYear.value = null
}, { immediate: true })

onMounted(() => {
  store.setBackground()
})
</script>

<template>
  <AsyncFade>
    <PageLoading v-if="isLoading || isAliasLoading || isResolvingAlias" />

    <div v-else-if="isError" class="flex items-center justify-center py-20 text-red-400">
      {{ t('ArtistListByType.unable_to_load_refresh_to_try_again') }}
    </div>

    <div v-else class="flex flex-col lg:flex-row gap-4 mt-4">
      <div class="contents lg:flex lg:flex-col lg:w-[400px] lg:shrink-0 lg:gap-4">
        <div class="w-full h-fit p-4 bg-black/5 dark:bg-white/5 rounded-xl">
          <div class="pb-4">
            <div class="flex items-start justify-between gap-2">
              <div class="font-bold text-2xl break-words min-w-0">
                {{ artistName }}
              </div>
              <AppButton size="sm" variant="ghost" :aria-label="t('Artist.edit')" :title="t('Artist.edit')" @click="editing = auth.requireLogin()">
                <LucidePencil class="size-4" />
              </AppButton>
            </div>
            <div v-if="artistInfo?.displayAlias?.length" class="text-sm text-gray-500 dark:text-gray-400 break-words mt-1">
              {{ artistInfo.displayAlias.join(' / ') }}
            </div>
            <div v-if="artistInfo?.isHoyomix || artistInfo?.isFormerHoyomix" class="font-normal text-base text-gray-500 dark:text-gray-400">
              {{ t(artistInfo?.isFormerHoyomix ? 'Artist.former_hoyomix_member' : 'Artist.hoyomix_member') }}
            </div>
          </div>
          <div v-if="artistInfo?.description?.trim()" class="text-sm mb-4">
            <div
              id="artist-description" ref="descriptionElement"
              class="whitespace-pre-wrap break-words leading-6"
              :class="{ 'detail-description-collapsed': !expanded }"
            >
              {{ artistInfo.description }}
            </div>
            <button
              v-if="overflowing" class="text-blue-500 cursor-pointer mt-1" aria-controls="artist-description"
              :aria-expanded="expanded" @click="expanded = !expanded"
            >
              {{ expanded ? t('Album.collapse_description') : t('Album.expand_description') }}
            </button>
          </div>
          <div class="font-bold mt-2 mb-1">
            {{ t('Artist.projects') }}
          </div>
          <div v-if="artistInfo" class="flex flex-col gap-0.5">
            <button
              v-for="product in artistProducts" :key="product"
              class="flex items-center px-2 py-1.5 rounded-lg transition-colors cursor-pointer text-left"
              :class="selectedProduct === product ? 'bg-black/10 dark:bg-white/10 font-medium' : 'hover:bg-gray-500/15'"
              @click="selectedProduct = selectedProduct === product ? null : product; selectedRole = null"
            >
              <LazyImg
                class="size-[20px] rounded-lg"
                :src="getProductIconUrl(product)"
                :alt="product"
              />
              <span class="ml-2 text-sm truncate flex-1">{{ product }}</span>
              <span class="text-xs text-gray-400 shrink-0 ml-2">{{ productSongCount.get(product) ?? 0 }}</span>
            </button>
          </div>

          <template v-if="allRoles.length">
            <div class="font-bold mt-4 mb-1">
              {{ t('Artist.roles') }}
            </div>
            <div class="flex flex-col gap-0.5">
              <button
                v-for="item in allRoles" :key="item.role"
                class="flex items-center justify-between px-2 py-1.5 rounded-lg transition-colors cursor-pointer text-left"
                :class="selectedRole === item.role ? 'bg-black/10 dark:bg-white/10 font-medium' : 'hover:bg-gray-500/15'"
                @click="selectedRole = selectedRole === item.role ? null : item.role"
              >
                <span class="text-sm truncate mr-2">{{ item.role }}</span>
                <span class="text-xs text-gray-400 shrink-0">{{ formatNumber(item.count) }}</span>
              </button>
            </div>
          </template>
        </div>
        <ContributionCard v-if="artistInfo" :id="artistInfo.id" class="order-last" type="artist" />
      </div>

      <div class="flex-1 overflow-hidden">
        <section v-if="availableYears.length > 1" class="mb-4">
          <h2 class="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
            {{ t('Artist.year') }}
          </h2>
          <FilterChips
            v-model="selectedYear"
            :options="[{ value: null, label: t('search.all') }, ...availableYears.map(year => ({ value: year, label: String(year) }))]"
            :aria-label="t('Artist.filter_by_year')"
          />
        </section>
        <ArtistAlbumList v-if="artistInfoResolved" :albums-list="albumsFilteredByYear" :artist-info="artistInfoResolved" :selected-role="selectedRole" :selected-product="selectedProduct" />
      </div>
      <ArtistProfileEditDialog v-if="artistInfo" v-model="editing" :artist="artistInfo" @renamed="replaceArtistName" />
    </div>
  </AsyncFade>
</template>

<style scoped>

</style>
