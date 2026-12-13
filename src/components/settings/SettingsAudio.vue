<script setup lang="ts">
import type { AudioQuality } from '@/types/player'
import { audioQualityOptions, getQualityName, mediaSourceRegionOptions } from '@/constants'
import { t } from '@/i18n'
import { useMediaSourceStore } from '@/store/media-source'
import { usePlayerStore } from '@/store/player'
import { canPlayQuality } from '@/utils/player-utils'

const player = usePlayerStore()
const { quality } = storeToRefs(player)
const mediaSource = useMediaSourceStore()

function formatLatency(ms: number | undefined): string {
  return ms == null ? '-' : `${Math.round(ms)}ms`
}

function regionLabel(region: string): string {
  return mediaSourceRegionOptions.find(o => o.value === region)?.label ?? region
}

function regionBadgeClass(region: string): string {
  return mediaSourceRegionOptions.find(o => o.value === region)?.badgeClass ?? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
}

function qualityText(qualities: number[]): string {
  return qualities.map(q => getQualityName(q)).join(' / ')
}

// 音频质量选项：使用所有媒体源支持的质量（并集）进行过滤；媒体源未加载时显示全部
const availableQualityOptions = computed(() => {
  if (!mediaSource.isLoaded || mediaSource.sources.length === 0)
    return audioQualityOptions.filter(o => canPlayQuality(o.value))
  const supported = new Set(mediaSource.sources.flatMap(s => s.supportedQualities))
  return audioQualityOptions.filter(o => supported.has(o.value) && canPlayQuality(o.value))
})
</script>

<template>
  <section id="settings-audio" class="scroll-mt-32 grid gap-4 py-6 border-t border-gray-200 dark:border-gray-700 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8" aria-labelledby="settings-audio-heading">
    <h2 id="settings-audio-heading" class="font-bold text-xl">
      {{ t('Settings.media_sources') }}
    </h2>
    <div class="min-w-0 space-y-6">
      <div>
        <div class="font-bold text-lg mb-2 flex items-center gap-2">
          {{ t('Settings.audio_source') }}<AppButton
            variant="outline"
            size="xs"
            :disabled="mediaSource.isTestingLatency"
            @click="mediaSource.testLatency()"
          >
            <LucideRefreshCw v-if="!mediaSource.isTestingLatency" class="size-3.5" />
            <LucideLoader2 v-else class="size-3.5 animate-spin" />{{ t('Settings.test_latency_again') }}
          </AppButton>
        </div>
        <AsyncFade>
          <div v-if="mediaSource.isLoaded" class="flex flex-wrap gap-2">
            <button
              class="w-64 text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer"
              :class="mediaSource.selectedSource === 'auto'
                ? 'bg-white dark:bg-[var(--theme-surface)] text-gray-700 dark:text-gray-300 border-blue-500'
                : 'bg-white dark:bg-[var(--theme-surface)] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:bg-gray-100 hover:dark:bg-gray-800'"
              @click="mediaSource.selectSource('auto')"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold">{{ t('Settings.automatic') }}</span>
              </div>
              <div class="text-sm mt-1 text-gray-500 dark:text-gray-400">
                <AsyncFade>
                  <div v-if="mediaSource.isTestingLatency">
                    <LucideLoader2 class="size-4 inline animate-spin mr-1" />{{ t('Settings.testing_latency') }}
                  </div>
                  <div v-else-if="mediaSource.autoPreferredNode">
                    {{ mediaSource.autoPreferredNode }}（{{ formatLatency(mediaSource.latencyResults[mediaSource.autoPreferredNode]) }}）
                  </div>
                  <div v-else>
                    {{ t('Settings.no_available_servers') }}
                  </div>
                </AsyncFade>
              </div>
            </button>

            <button
              v-for="source in mediaSource.sources"
              :key="source.name"
              class="w-64 text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer"
              :class="mediaSource.selectedSource === source.name
                ? 'bg-white dark:bg-[var(--theme-surface)] text-gray-700 dark:text-gray-300 border-blue-500'
                : 'bg-white dark:bg-[var(--theme-surface)] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:bg-gray-100 hover:dark:bg-gray-800'"
              @click="mediaSource.selectSource(source.name)"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="font-bold truncate">{{ source.name }}</span>
                  <span
                    class="text-xs px-1.5 py-0.5 rounded shrink-0"
                    :class="regionBadgeClass(source.region)"
                  >
                    {{ regionLabel(source.region) }}
                  </span>
                </div>
                <span class="text-sm shrink-0">
                  {{ formatLatency(mediaSource.latencyResults[source.name]) }}
                </span>
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                {{ t('Settings.supported_quality', { p0: qualityText(source.supportedQualities) }) }}
              </div>
            </button>
          </div>
          <div v-else role="status" class="flex items-center justify-center py-4 text-gray-400">
            <LucideLoader2 class="size-5 animate-spin mr-2" />{{ t('Settings.loading_audio_source_configuration') }}
          </div>
        </AsyncFade>
        <div class="text-sm text-gray-600 dark:text-gray-400 mt-2">
          {{ t('Settings.automatic_mode_selects_an_audio_source_based_on_latency') }}
        </div>
      </div>

      <div>
        <div class="font-bold text-lg mb-2">
          {{ t('Settings.audio_quality') }}
        </div>
        <RadioGroup
          :aria-label="t('Settings.audio_quality')"
          :options="availableQualityOptions"
          :model-value="quality"
          @update:model-value="player.switchQuality($event as AudioQuality)"
        />
        <div v-if="availableQualityOptions.length === 0" class="text-sm text-gray-500 dark:text-gray-400 mt-2">
          {{ t('Settings.no_audio_quality_options_available') }}
        </div>
      </div>
    </div>
  </section>
</template>
