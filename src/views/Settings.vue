<script setup lang="ts">
import { toast } from 'vue-sonner'
import ChangelogContent from '@/components/ChangelogContent.vue'
import { useChangelogQuery, useListeningQuery } from '@/composables/queries'
import { useImageCache } from '@/composables/useImageCache'
import { usePageScroll } from '@/composables/usePageScroll'
import { usePageSeo } from '@/composables/usePageSeo'
import { appGithubRepoUrl, appVersion, getAppDescription } from '@/constants'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { useMainStore } from '@/store/main'
import { playStatsEnabled } from '@/utils/listening-queue'
import { formatDateTime } from '@/utils/time'

const store = useMainStore()
const auth = useAuthStore()
const { data: preference, isError: preferenceError, refetch: refreshPreference } = useListeningQuery(true)
const personal = computed(() => preference.value && preference.value.uid === auth.user?.id ? preference.value : undefined)
const showPrivacy = computed(() => playStatsEnabled.value || (auth.isLoggedIn && (!!personal.value || preferenceError.value)))
const { supported: imageCacheSupported, bytes: imageCacheBytes, count: imageCacheCount, busy: imageCacheBusy, error: imageCacheError, update: updateImageCache } = useImageCache()
const imageCacheSize = computed(() => imageCacheBytes.value === null ? t('Settings.reading') : `${(imageCacheBytes.value / 1024 / 1024).toFixed(2)} MB`)

async function clearImageCache() {
  if (await updateImageCache('clear'))
    toast.success(t('Settings.image_cache_cleared'))
  else
    toast.error(imageCacheError.value || t('Settings.failed_to_clear_image_cache_please_try_again_later'))
}

usePageSeo({
  title: () => t('DesktopSidebar.settings'),
  description: () => t('Settings.user_settings'),
  path: '/settings',
  noindex: true,
})

const buildTime = computed(() => formatDateTime(window.__BUILD_TIME__))

const activeSection = ref('settings-appearance')
const { scrollY } = usePageScroll()
const settingsSections = computed(() => [
  { id: 'settings-appearance', label: t('Settings.appearance') },
  { id: 'settings-audio', label: t('Settings.media_sources') },
  { id: 'settings-lyrics', label: t('Settings.lyrics') },
  { id: 'settings-player', label: t('Settings.player') },
  { id: 'settings-account', label: t('Settings.account') },
  ...(showPrivacy.value ? [{ id: 'settings-privacy', label: t('Privacy.title') }] : []),
  { id: 'settings-cache', label: t('Settings.cache') },
  { id: 'settings-about', label: t('Settings.about') },
  { id: 'settings-changelog', label: t('Settings.changelog') },
])

function updateActiveSection() {
  const visible = settingsSections.value.filter(({ id }) => {
    const section = document.getElementById(id)
    return section && section.getBoundingClientRect().top <= 144
  })
  activeSection.value = visible.at(-1)?.id ?? settingsSections.value[0].id
}

watch([scrollY, showPrivacy], updateActiveSection, { flush: 'post' })

const { data: changelogData, isLoading: isChangelogLoading, isError: isChangelogError, error: changelogError } = useChangelogQuery()

const changelog = computed(() => changelogData.value?.['hoyomix.changelog'] ?? '')

watch(isChangelogError, (val) => {
  if (val)
    toast.error(t('Settings.failed_to_load_changelog', { p0: changelogError.value?.message ?? t('App.unknown_error') }))
})

function openGithubRepo() {
  window.open(appGithubRepoUrl, '_blank')
}

onMounted(() => {
  store.setBackground()
  updateActiveSection()
})
</script>

<template>
  <div>
    <PageHeader :title="t('DesktopSidebar.settings')" :subtitle="t('Settings.a_few_settings_you_may_find_useful')" />

    <nav :aria-label="t('Settings.settings_categories')" class="sticky top-4 z-[9] w-max max-w-full rounded-2xl border border-gray-300/80 dark:border-gray-700/70 bg-white/90 dark:bg-[var(--theme-surface)]/70 p-1.5 shadow-md dark:shadow-none backdrop-blur-xl">
      <div class="flex gap-1 overflow-x-auto">
        <RouterLink
          v-for="section in settingsSections"
          :key="section.id"
          :to="{ hash: `#${section.id}` }"
          class="shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
          :class="activeSection === section.id ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 hover:dark:bg-gray-800 hover:text-gray-900 hover:dark:text-gray-100'"
          :aria-current="activeSection === section.id ? 'location' : undefined"
          @click="activeSection = section.id"
        >
          {{ section.label }}
        </RouterLink>
      </div>
    </nav>

    <div class="mt-6">
      <SettingsAppearance />
      <SettingsAudio />
      <SettingsLyrics />
      <SettingsPlayer />
      <SettingsAccount />
      <SettingsPrivacy v-if="showPrivacy" :personal="personal" :is-error="preferenceError" @refresh="refreshPreference()" />

      <section id="settings-cache" class="scroll-mt-32 grid gap-4 border-t border-gray-200 dark:border-gray-700 py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8" aria-labelledby="settings-cache-heading">
        <h2 id="settings-cache-heading" class="font-bold text-xl">
          {{ t('Settings.cache') }}
        </h2>
        <div class="min-w-0 space-y-3">
          <div class="font-bold text-lg">
            {{ t('Settings.image_cache') }}
          </div>
          <template v-if="imageCacheSupported">
            <p aria-live="polite" class="text-sm text-gray-600 dark:text-gray-400">
              {{ t('Settings.100_mb_used', { p0: imageCacheSize }) }}<span v-if="imageCacheBytes !== null">{{ t('Settings.image', { p0: imageCacheCount }, Number(imageCacheCount)) }}</span>
            </p>
            <div class="flex flex-wrap gap-2">
              <AppButton variant="outline" size="sm" :disabled="imageCacheBusy" @click="updateImageCache()">
                <LucideRefreshCw class="size-4" :class="imageCacheBusy ? 'animate-spin' : ''" />{{ t('Settings.refresh_usage') }}
              </AppButton>
              <AppButton variant="outline" size="sm" :disabled="imageCacheBusy || imageCacheBytes === 0" @click="clearImageCache">
                <LucideTrash2 class="size-4" />{{ t('Settings.clear_image_cache') }}
              </AppButton>
            </div>
            <p v-if="imageCacheError" role="alert" class="text-sm text-red-600 dark:text-red-400">
              {{ imageCacheError }}
            </p>
          </template>
          <p v-else class="text-sm text-gray-600 dark:text-gray-400">
            {{ t('Settings.image_caching_is_unavailable_in_this_browser_or_environment') }}
          </p>
        </div>
      </section>

      <section id="settings-about" class="scroll-mt-32 grid gap-4 border-t border-gray-200 dark:border-gray-700 py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8" aria-labelledby="settings-about-heading">
        <h2 id="settings-about-heading" class="font-bold text-xl">
          {{ t('Settings.about') }}
        </h2>
        <div class="min-w-0 space-y-4">
          <div class="flex gap-4">
            <img
              src="/favicon.png"
              :alt="t('Settings.application_icon')"
              class="size-16 shrink-0"
            >
            <div>
              {{ getAppDescription() }}
            </div>
          </div>
          <div>
            <div>
              {{ t('Settings.current_version') }}<span>v{{ appVersion }}</span>
              <span class="border rounded-md px-1 py-0.5 text-sm text-green-700 dark:text-green-400 ml-2">{{ t('Settings.beta') }}</span>
            </div>
            <div class="mt-2">
              {{ t('Settings.built_on', { p0: buildTime }) }}
            </div>
            <div class="mt-2 flex gap-2">
              <AppButton @click="$router.push({ name: 'Feedback' })">
                {{ t('Settings.report_an_issue') }}
              </AppButton>

              <AppButton @click="openGithubRepo">
                GitHub
              </AppButton>
              <br>
            </div>

            <div class="mt-2 px-4 py-2 bg-red-50 dark:bg-red-500/15 rounded-lg border border-red-500">
              <div class="font-bold text-red-500">
                {{ t('Settings.notice') }}
              </div>{{ t('Settings.this_is_a_fanmade_website_and_is_not_affiliated') }}
            </div>
          </div>
        </div>
      </section>

      <section id="settings-changelog" class="scroll-mt-32 grid gap-4 border-t border-gray-200 dark:border-gray-700 py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8" aria-labelledby="settings-changelog-heading">
        <h2 id="settings-changelog-heading" class="font-bold text-xl">
          {{ t('Settings.changelog') }}
        </h2>
        <div class="min-w-0">
          <AsyncFade>
            <div v-if="isChangelogLoading" role="status" class="flex items-center justify-center py-4 text-gray-400">
              <LucideLoader2 class="size-5 animate-spin mr-2" />{{ t('App.loading') }}
            </div>
            <div v-else-if="isChangelogError" class="flex items-center justify-center py-4 text-red-400">
              {{ t('ArtistListByType.unable_to_load_refresh_to_try_again') }}
            </div>
            <ChangelogContent v-else :content="changelog" />
          </AsyncFade>
        </div>
      </section>
    </div>
  </div>
</template>
