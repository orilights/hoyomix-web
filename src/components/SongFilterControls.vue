<script setup lang="ts">
import type { SongFilterParams } from '@/types/song-filter'
import { autoUpdate, flip, hide, offset, shift, size, useFloating } from '@floating-ui/vue'
import { createReusableTemplate, onClickOutside, useEventListener, useMediaQuery, useVirtualList } from '@vueuse/core'
import { useArtistOverviewQuery, useMapTreeQuery, useSongTagsQuery } from '@/composables/queries'
import { artistTypeSort } from '@/constants'
import { t } from '@/i18n'
import { useMainStore } from '@/store/main'
import { groupSongTags } from '@/types/song-tag'
import { buildRegionIndex } from '@/utils/regions'
import { readSongFilter } from '@/utils/song-filter'

const props = defineProps<{ filter: SongFilterParams }>()
const emit = defineEmits<{ apply: [filter: SongFilterParams] }>()
const store = useMainStore()
const desktop = useMediaQuery('(min-width: 768px)')
const collapsed = ref(false)
const drawer = ref(false)
const draft = ref(readSongFilter())
const current = computed(() => drawer.value ? draft.value : props.filter)
const [DefineFields, Fields] = createReusableTemplate()
const groups = computed(() => [
  { key: 'mapIds', title: t('DesktopSidebar.regions'), mode: null },
  { key: 'artistIds', title: t('Artists.title'), mode: 'artistMode' },
  { key: 'tagIds', title: t('DesktopSidebar.tags'), mode: 'tagMode' },
] as const)
type GroupKey = typeof groups.value[number]['key']
type Field = GroupKey | 'productIds'
const active = ref<GroupKey>('mapIds')
const picker = ref(false)
const keyword = ref('')
const expanded = ref(new Set<number>())
const modes = computed(() => [
  { key: 'any' as const, label: t('SongFilter.any') },
  { key: 'all' as const, label: t('SongFilter.all') },
])
const maps = useMapTreeQuery(ref('genshin'), ref(true))
const artists = useArtistOverviewQuery()
const tags = useSongTagsQuery()
const queries = { mapIds: maps, artistIds: artists, tagIds: tags }
const options = computed(() => queries[active.value])
const regions = computed(() => buildRegionIndex(maps.data.value ?? []))
const term = computed(() => keyword.value.trim().toLowerCase())
const regionRows = computed(() => [...regions.value.values()].filter(({ node, path }) => term.value
  ? node.name.toLowerCase().includes(term.value)
  : path.slice(0, -1).every(parent => expanded.value.has(parent.id))))
const matches = computed(() => (artists.data.value ?? []).filter(a =>
  !term.value || [a.name, ...a.alias].some(s => s.toLowerCase().includes(term.value))))
const { list, containerProps, wrapperProps, scrollTo } = useVirtualList(matches, { itemHeight: 32, overscan: 8 })
watch(term, () => {
  if (active.value === 'artistIds' && matches.value.length)
    scrollTo(0)
})
const tagGroups = computed(() => groupSongTags(tags.data.value ?? []))
const labels = computed(() => ({
  productIds: new Map(store.productList.map(p => [p.productId, p.name])),
  mapIds: new Map([...regions.value].map(([id, r]) => [id, r.node.name])),
  artistIds: new Map(artists.data.value?.map(a => [a.id, a.name])),
  tagIds: new Map(tags.data.value?.map(tag => [tag.id, tag.name])),
}))
const rolesByArtist = computed(() => new Map(artists.data.value?.map(a => [a.id, a.roles])))
function roleOptions(id: number) {
  const roles = rolesByArtist.value.get(id) ?? []
  const selected = current.value.artistRoles[id]
  const ordered = new Set([...artistTypeSort.filter(role => roles.includes(role)), ...roles])
  if (selected)
    ordered.add(selected)
  return [
    { value: '', label: t('SongFilter.any_role') },
    ...Array.from(ordered, role => ({ value: role, label: role })),
  ]
}
function setRole(id: number, value: string | number) {
  const artistRoles = { ...current.value.artistRoles }
  if (value)
    artistRoles[id] = String(value)
  else
    delete artistRoles[id]
  update({ artistRoles })
}
const chips = computed(() => {
  const f = props.filter
  const fields: Field[] = ['productIds', 'mapIds', 'artistIds', 'tagIds']
  return [
    ...fields.flatMap(key => (key === 'productIds' ? store.sortProductKeys(f[key]) : f[key]).map(id => ({
      key: key + id,
      label: [labels.value[key].get(id) ?? String(id), key === 'artistIds' && f.artistRoles[id]].filter(Boolean).join(' · '),
      remove: () => toggle(key, id),
    }))),
    ...(['dateFrom', 'dateTo'] as const).filter(key => f[key]).map(key => ({
      key,
      label: (key === 'dateFrom' ? '≥ ' : '≤ ') + f[key],
      remove: () => update({ [key]: '' }),
    })),
  ]
})
function supportsMaps(f: SongFilterParams) {
  return !f.productIds.length || !store.productList.length || store.productList.some(p => p.alias === 'genshin' && f.productIds.includes(p.productId))
}
function update(patch: Partial<SongFilterParams>) {
  const next = { ...current.value, ...patch }
  if (patch.artistIds)
    next.artistRoles = Object.fromEntries(next.artistIds.filter(id => next.artistRoles[id]).map(id => [id, next.artistRoles[id]]))
  if (!supportsMaps(next))
    next.mapIds = []
  if (drawer.value)
    draft.value = next
  else
    emit('apply', next)
}
function toggle(key: Field, id: number) {
  const values = current.value[key]
  update({ [key]: values.includes(id) ? values.filter(v => v !== id) : [...values, id] })
}
const pickerId = useId()
const trigger = shallowRef<HTMLElement | null>(null)
const menu = useTemplateRef<HTMLElement>('menu')
const drawerHost = useTemplateRef<HTMLElement>('drawerHost')
const { floatingStyles, middlewareData } = useFloating(trigger, menu, {
  placement: 'bottom-start',
  strategy: 'fixed',
  whileElementsMounted: autoUpdate,
  middleware: [
    offset(6),
    flip({ padding: 8, crossAxis: false }),
    shift({ padding: 8 }),
    size({
      padding: 8,
      apply({ availableHeight, availableWidth, elements }) {
        Object.assign(elements.floating.style, {
          maxHeight: `${Math.max(0, availableHeight)}px`,
          maxWidth: `${Math.max(0, availableWidth)}px`,
        })
      },
    }),
    hide(),
  ],
})

function closePicker(restoreFocus = false) {
  picker.value = false
  if (restoreFocus)
    trigger.value?.focus({ preventScroll: true })
  trigger.value = null
}

async function togglePicker(key: GroupKey, event: MouseEvent) {
  if (picker.value && key === active.value) {
    closePicker()
    return
  }
  trigger.value = event.currentTarget as HTMLElement
  keyword.value = ''
  active.value = key
  picker.value = true
  await nextTick()
  const target = desktop.value ? menu.value?.querySelector('input') ?? menu.value : menu.value
  target?.focus({ preventScroll: true })
}

onClickOutside(menu, () => closePicker(), { ignore: [trigger] })
useEventListener(document, 'keydown', (event) => {
  if (picker.value && event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closePicker(true)
  }
}, { capture: true })
watch(() => middlewareData.value.hide?.referenceHidden, (hidden) => {
  if (hidden)
    closePicker()
})
watch([drawer, collapsed], () => closePicker())

const name = ref(props.filter.name)
let timer: ReturnType<typeof setTimeout> | undefined
watch(() => props.filter.name, (value) => {
  clearTimeout(timer)
  name.value = value
})
watch(name, (value) => {
  clearTimeout(timer)
  if (value.trim() !== props.filter.name)
    timer = setTimeout(() => emit('apply', { ...props.filter, name: value.trim() }), 300)
})
onUnmounted(() => clearTimeout(timer))
function openDrawer() {
  clearTimeout(timer)
  const next = { ...props.filter, name: name.value.trim() }
  if (next.name !== props.filter.name)
    emit('apply', next)
  draft.value = next
  drawer.value = true
}
function applyDrawer() {
  drawer.value = false
  emit('apply', draft.value)
}
watch(desktop, () => {
  closePicker()
  drawer.value = false
})
const yearOptions = computed(() => {
  const years = new Set(store.albumList.map(album => album.publishDate.slice(0, 4)).filter(year => /^\d{4}$/.test(year)))
  return [...years].sort().reverse().map(year => ({ value: year, label: year }))
})
const selectedYear = computed(() => {
  const { dateFrom, dateTo } = current.value
  const year = dateFrom.slice(0, 4)
  return dateFrom === `${year}-01-01` && dateTo === `${year}-12-31` ? year : ''
})
function selectYear(year: string | number) {
  update({ dateFrom: `${year}-01-01`, dateTo: `${year}-12-31` })
}

const invalid = computed(() => !!current.value.dateTo && current.value.dateFrom > current.value.dateTo)
function reset() {
  clearTimeout(timer)
  if (!drawer.value)
    name.value = ''
  update(readSongFilter())
}
</script>

<template>
  <section class="rounded-2xl bg-black/5 dark:bg-white/5 p-3 md:p-5">
    <div class="flex items-center gap-2">
      <div class="relative flex-1 min-w-0">
        <LucideSearch class="absolute left-3 top-3 size-4 text-gray-400" />
        <input v-model="name" :placeholder="t('SongFilter.search')" :aria-label="t('SongFilter.search')" class="w-full min-w-0 h-10 rounded-lg bg-white/75 dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-blue-400 pl-9 pr-9">
        <AppButton v-if="name" icon-only variant="ghost" class="absolute right-1 top-0.5" :aria-label="t('AlbumPickerDialog.clear')" @click="name = ''">
          <LucideX class="size-4" />
        </AppButton>
      </div>
      <AppButton v-if="desktop" variant="ghost" @click="reset">
        <LucideRotateCcw class="size-4" />{{ t('SongFilter.reset') }}
      </AppButton>
      <AppButton @click="desktop ? collapsed = !collapsed : openDrawer()">
        <LucideListFilter class="size-4" />
        {{ desktop && !collapsed ? t('SongFilter.collapse') : t('SongFilter.filter') }}
        <span v-if="chips.length && (!desktop || collapsed)" class="text-blue-500">{{ chips.length }}</span>
      </AppButton>
    </div>
    <div v-if="!desktop && chips.length" class="flex gap-2 overflow-x-auto pt-3">
      <AppButton v-for="chip in chips" :key="chip.key" size="sm" shape="pill" class="shrink-0" @click="chip.remove">
        {{ chip.label }}<LucideX class="size-3" />
      </AppButton>
    </div>
    <DefineFields>
      <div class="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm md:items-center">
        <span>{{ t('SongFilter.game') }}</span>
        <div class="flex flex-wrap gap-2">
          <AppButton v-for="p in store.productList" :key="p.productId" size="sm" :aria-pressed="current.productIds.includes(p.productId)" :variant="current.productIds.includes(p.productId) ? 'primary' : 'secondary'" @click="toggle('productIds', p.productId)">
            {{ p.name }}
          </AppButton>
        </div>
        <span>{{ t('SongFilter.date') }}</span>
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex flex-1 basis-68 max-w-sm gap-2 items-center min-w-0">
            <input class="w-full min-w-0 h-9 rounded-lg bg-white/75 dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-blue-400 px-2" type="date" :aria-label="t('SongFilter.from')" :value="current.dateFrom" @change="update({ dateFrom: ($event.target as HTMLInputElement).value })">
            <span>–</span>
            <input class="w-full min-w-0 h-9 rounded-lg bg-white/75 dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-blue-400 px-2" type="date" :aria-label="t('SongFilter.to')" :value="current.dateTo" @change="update({ dateTo: ($event.target as HTMLInputElement).value })">
          </div>
          <div class="flex items-center gap-2">
            <AppSelect
              :model-value="selectedYear"
              :options="yearOptions"
              :placeholder="t('Artist.year')"
              :aria-label="t('Albums.release_year')"
              @update:model-value="selectYear"
            />
            <AppButton v-if="current.dateFrom || current.dateTo" variant="ghost" @click="update({ dateFrom: '', dateTo: '' })">
              {{ t('AlbumPickerDialog.clear') }}
            </AppButton>
          </div>
        </div>
        <p v-if="invalid && drawer" role="alert" class="text-red-500 md:col-start-2">
          {{ t('SongFilter.invalid') }}
        </p>
        <template v-for="group in groups" :key="group.key">
          <span>{{ group.title }}</span>
          <div class="flex flex-wrap items-center gap-2">
            <AppButton size="sm" :aria-label="group.title" :disabled="group.key === 'mapIds' && !supportsMaps(current)" aria-haspopup="dialog" :aria-expanded="picker && active === group.key" :aria-controls="picker && active === group.key ? pickerId : undefined" @click="togglePicker(group.key, $event)">
              {{ t('SongFilter.select') }}<LucideChevronDown class="size-4 transition-transform" :class="{ 'rotate-180': picker && active === group.key }" />
            </AppButton>
            <template v-if="group.key === 'artistIds'">
              <div v-for="id in current.artistIds" :key="id" class="inline-flex items-center max-w-full rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-300">
                <AppButton size="sm" variant="ghost" class="min-w-0 !px-2" @click="toggle('artistIds', id)">
                  <span class="truncate">{{ labels.artistIds.get(id) ?? id }}</span>
                  <LucideX class="size-3 shrink-0" />
                </AppButton>
                <AppSelect
                  class="!h-8 !px-2 !gap-1 !text-xs max-w-36 shrink-0"
                  :aria-label="t('SongFilter.role', { p0: labels.artistIds.get(id) ?? id })"
                  :model-value="current.artistRoles[id] ?? ''"
                  :options="roleOptions(id)"
                  @update:model-value="setRole(id, $event)"
                />
              </div>
            </template>
            <template v-else>
              <AppButton v-for="id in current[group.key]" :key="id" size="sm" shape="pill" class="text-blue-600 dark:text-blue-300" @click="toggle(group.key, id)">
                {{ labels[group.key].get(id) ?? id }}<LucideX class="size-3" />
              </AppButton>
            </template>
            <SegmentSwitch v-if="group.mode && current[group.key].length > 1" class="ml-auto" :options="modes" :model-value="current[group.mode]" @update:model-value="update({ [group.mode!]: $event })" />
          </div>
        </template>
      </div>
    </DefineFields>
    <Fields v-if="desktop && !collapsed" class="mt-4" />
    <AppDialog v-model="drawer" bottom :title="t('SongFilter.filter')">
      <div class="p-5 max-h-[min(65dvh,100dvh-180px)] overflow-y-auto overscroll-contain">
        <Fields />
      </div>
      <div ref="drawerHost" />
      <template #footer>
        <div class="flex justify-between p-4">
          <AppButton @click="reset">
            {{ t('SongFilter.reset') }}
          </AppButton>
          <AppButton variant="primary" :disabled="invalid" @click="applyDrawer">
            {{ t('SongFilter.done') }}
          </AppButton>
        </div>
      </template>
    </AppDialog>
    <Teleport v-if="picker" :to="drawerHost ?? 'body'">
      <div
        :id="pickerId"
        ref="menu"
        role="dialog"
        tabindex="-1"
        :aria-label="groups.find(g => g.key === active)?.title"
        class="z-[990] flex flex-col w-80 rounded-xl shadow-xl ring-1 ring-black/10 dark:ring-white/10 bg-white dark:bg-[var(--theme-surface)] text-gray-900 dark:text-gray-100 text-sm outline-none overflow-hidden"
        :style="floatingStyles"
      >
        <div class="flex flex-col min-h-0 p-2">
          <input v-if="active !== 'tagIds'" v-model="keyword" class="w-full min-w-0 shrink-0 h-8 rounded-md bg-black/5 dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-blue-400 px-2 mb-1.5" type="search" :placeholder="t('SongFilter.find')" :aria-label="t('SongFilter.find')">
          <p v-if="options.isPending.value">
            {{ t('App.loading') }}
          </p>
          <AppButton v-else-if="options.isError.value" @click="options.refetch()">
            {{ t('Playlists.unable_to_load_retry') }}
          </AppButton>
          <div v-else-if="active === 'artistIds'" v-bind="containerProps" class="h-64 min-h-0 overscroll-contain">
            <div v-bind="wrapperProps">
              <button v-for="{ data: artist } in list" :key="artist.id" class="flex items-center text-left w-full h-8 rounded-md text-sm px-2 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 aria-pressed:bg-blue-500/10 aria-pressed:text-blue-500" :aria-pressed="current.artistIds.includes(artist.id)" @click="toggle('artistIds', artist.id)">
                <span class="truncate">{{ artist.name }}</span>
                <LucideCheck v-if="current.artistIds.includes(artist.id)" class="ml-auto size-4 shrink-0" />
              </button>
            </div>
            <p v-if="!matches.length">
              {{ t('SearchModal.no_results_found') }}
            </p>
          </div>
          <div v-else-if="active === 'mapIds'" class="h-64 min-h-0 overscroll-contain overflow-y-auto">
            <div v-for="{ node, path } in regionRows" :key="node.id" class="flex items-center" :style="{ paddingLeft: term ? 0 : `${(path.length - 1) * 12}px` }">
              <AppButton v-if="!term && node.children.length" icon-only size="xs" variant="ghost" :aria-label="t('SongFilter.expand', { p0: node.name })" :aria-expanded="expanded.has(node.id)" @click="expanded.has(node.id) ? expanded.delete(node.id) : expanded.add(node.id)">
                <LucideChevronRight class="size-4" :class="{ 'rotate-90': expanded.has(node.id) }" />
              </AppButton>
              <button class="flex items-center text-left w-full min-h-8 rounded-md text-sm px-2 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 aria-pressed:bg-blue-500/10 aria-pressed:text-blue-500" :class="{ 'ml-6': !term && !node.children.length }" :aria-pressed="current.mapIds.includes(node.id)" @click="toggle('mapIds', node.id)">
                {{ term ? path.map(p => p.name).join(' / ') : node.name }}
                <LucideCheck v-if="current.mapIds.includes(node.id)" class="ml-auto size-4 shrink-0" />
              </button>
            </div>
            <p v-if="!regionRows.length">
              {{ t('SearchModal.no_results_found') }}
            </p>
          </div>
          <div v-else class="max-h-72 min-h-0 overflow-y-auto overscroll-contain space-y-2">
            <p v-if="!tagGroups.length">
              {{ t('SongTags.no_tags') }}
            </p>
            <div v-for="group in tagGroups" :key="group.value">
              <h3 class="text-xs mb-1 font-medium text-gray-500 dark:text-gray-400">
                {{ group.label }}
              </h3>
              <div class="flex flex-wrap gap-1">
                <AppButton v-for="tag in group.tags" :key="tag.id" size="xs" :aria-pressed="current.tagIds.includes(tag.id)" :variant="current.tagIds.includes(tag.id) ? 'primary' : 'secondary'" @click="toggle('tagIds', tag.id)">
                  {{ tag.name }}<small v-if="!tag.enabled">{{ t('SongTagEditDialog.disabled') }}</small>
                </AppButton>
              </div>
            </div>
          </div>
        </div>
        <div class="px-2 py-1.5 flex justify-between border-t border-black/5 dark:border-white/10">
          <AppButton size="xs" variant="ghost" :disabled="!current[active].length" @click="update({ [active]: [] })">
            {{ t('AlbumPickerDialog.clear') }}
          </AppButton>
          <AppButton size="xs" variant="primary" @click="closePicker(true)">
            {{ t('SongFilter.done') }}
          </AppButton>
        </div>
      </div>
    </Teleport>
  </section>
</template>
