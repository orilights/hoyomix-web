<script setup lang="ts">
import type { PlayerBarTheme } from '@/types/player'
import { usePreferredReducedMotion } from '@vueuse/core'
import draggable from 'vuedraggable'
import { t } from '@/i18n'
import { useLanguageStore } from '@/store/language'
import { useMainStore } from '@/store/main'
import { usePlayerStore } from '@/store/player'

const store = useMainStore()
const player = usePlayerStore()
const { playerBarTheme } = storeToRefs(player)
const language = useLanguageStore()
const reducedMotion = usePreferredReducedMotion()
const sidebarItems = computed({
  get: () => store.orderedSidebarItems,
  set: (items) => {
    store.sidebarOrder = items.map(item => item.name)
  },
})
const languageOptions = computed(() => [
  { value: 'auto', label: t('language.follow_browser') },
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
])
const playerBarThemeOptions = computed(() => [
  { value: 'follow', label: t('Settings.follow_theme_mode') },
  { value: 'dark', label: t('Settings.dark') },
])
</script>

<template>
  <section id="settings-appearance" class="scroll-mt-32 grid gap-4 py-6 border-t border-gray-200 dark:border-gray-700 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8" aria-labelledby="settings-appearance-heading">
    <h2 id="settings-appearance-heading" class="font-bold text-xl">
      {{ t('Settings.appearance') }}
    </h2>
    <div class="min-w-0">
      <div class="font-bold text-lg mb-2">
        {{ t('Settings.theme') }}
      </div>
      <ThemeSwitcher />
      <p class="text-sm text-gray-600 dark:text-gray-400 mt-2">
        {{ t('Settings.system_mode_automatically_switches_between_light_and_dark_based') }}
      </p>
      <div class="mt-6">
        <div id="player-bar-theme-heading" class="font-bold text-lg mb-2">
          {{ t('Settings.player_bar_theme') }}
        </div>
        <RadioGroup
          aria-labelledby="player-bar-theme-heading"
          :options="playerBarThemeOptions"
          :model-value="playerBarTheme"
          @update:model-value="playerBarTheme = $event as PlayerBarTheme"
        />
      </div>
      <div class="mt-6">
        <label id="language-label" class="mb-2 block text-lg font-bold">{{ t('language.label') }}</label>
        <AppSelect
          class="w-full sm:w-64"
          :model-value="language.preference"
          :options="languageOptions"
          aria-labelledby="language-label"
          @update:model-value="language.setPreference($event)"
        />
      </div>
      <div class="mt-6">
        <h3 id="settings-sidebar-heading" class="mb-2 text-lg font-bold">
          {{ t('Settings.customize_sidebar') }}
        </h3>
        <span id="settings-sidebar-sort-help" class="sr-only">{{ t('Settings.sidebar_keyboard_reorder') }}</span>
        <draggable
          v-model="sidebarItems"
          tag="ul"
          item-key="name"
          handle=".sidebar-drag-handle"
          ghost-class="opacity-40"
          :animation="reducedMotion === 'reduce' ? 0 : 180"
          :force-fallback="true"
          :fallback-on-body="true"
          :fallback-tolerance="4"
          class="flex flex-wrap gap-2"
          aria-labelledby="settings-sidebar-heading"
        >
          <template #item="{ element: item }">
            <li
              class="flex max-w-full items-center rounded-full border border-gray-200 dark:border-gray-700 bg-gray-500/5 text-gray-700 dark:text-gray-300"
              :class="{ 'opacity-70': !item.required && store.sidebarHiddenItems.includes(item.name) }"
            >
              <div
                role="group"
                tabindex="0"
                aria-describedby="settings-sidebar-sort-help"
                aria-keyshortcuts="ArrowLeft ArrowRight"
                :aria-label="t('SongList.drag_to_reorder_alternate', { p0: t(item.label) })"
                class="sidebar-drag-handle flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm cursor-grab active:cursor-grabbing select-none touch-none focus-visible:outline-2 focus-visible:outline-blue-500"
                @keydown.left.prevent="store.moveSidebarItem(item.name, -1)"
                @keydown.right.prevent="store.moveSidebarItem(item.name, 1)"
              >
                <LucideGripVertical class="size-3.5 shrink-0 text-gray-400" aria-hidden="true" />
                <component :is="item.icon" class="size-3.5 shrink-0" aria-hidden="true" />
                <span class="truncate">{{ t(item.label) }}</span>
              </div>
              <AppButton
                v-if="!item.required"
                icon-only
                shape="pill"
                size="sm"
                variant="ghost"
                class="mr-0.5 shrink-0"
                :aria-label="t('Settings.show_sidebar_item', { p0: t(item.label) })"
                :title="t('Settings.show_sidebar_item', { p0: t(item.label) })"
                :aria-pressed="!store.sidebarHiddenItems.includes(item.name)"
                @click="store.toggleSidebarItem(item.name)"
              >
                <LucideEyeOff v-if="store.sidebarHiddenItems.includes(item.name)" class="size-4" />
                <LucideEye v-else class="size-4" />
              </AppButton>
            </li>
          </template>
        </draggable>
      </div>
    </div>
  </section>
</template>
