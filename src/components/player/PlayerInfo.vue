<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core'
import { audioQualityOptions, getQualityName, mediaSourceRegionOptions } from '@/constants'
import { t } from '@/i18n'
import { useEffectsStore } from '@/store/effects'
import { usePlayerStore } from '@/store/player'
import { getAudioPlayer, normalizationLimits } from '@/utils/player'
import { formatDuration } from '@/utils/time'

const effects = useEffectsStore()
const player = usePlayerStore()
const audio = getAudioPlayer()
const info = shallowRef(audio.getPlaybackInfo())

// 弹窗内容仅在打开时挂载，读取自动换源和 Web Audio 实时增益。
function refresh() {
  info.value = audio.getPlaybackInfo()
}
useIntervalFn(refresh, 250)
watch(() => player.currentSong?.songId, refresh)

const media = computed(() => player.currentMediaItems.find(item => item.url === info.value.url))
const status = computed(() => {
  if (info.value.failed)
    return t('PlayerInfo.failed')
  if (player.isLoading)
    return t('App.loading')
  if (!info.value.url)
    return t('PlayerInfo.idle')
  return player.isPlaying ? t('PlayerInfo.playing') : t('PlayerInfo.paused')
})

function enabled(value: boolean) {
  return value ? t('Settings.enabled') : t('Settings.disabled')
}

function db(value: number) {
  const rounded = Math.round(value * 10) / 10
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)} dB`
}

const playback = computed(() => {
  const item = media.value
  const region = mediaSourceRegionOptions.find(r => r.value === item?.region)?.label || item?.region
  const quality = audioQualityOptions.find(q => q.value === item?.quality)
  return [
    [t('Settings.audio_source'), item ? [item.sourceName, region].filter(Boolean).join(' · ') : '—'],
    [t('Settings.audio_quality'), item ? [getQualityName(item.quality), quality?.desc].filter(Boolean).join(' · ') : '—'],
    ...(item && item.quality !== player.quality ? [[t('PlayerInfo.preferred'), getQualityName(player.quality)]] : []),
    [t('PlayerFullscreen.volume'), `${Math.round(info.value.volume * 100)}%`],
    ...(info.value.sampleRate ? [[t('PlayerInfo.sample_rate'), `${info.value.sampleRate} Hz`]] : []),
  ]
})

const context = computed(() => {
  if (!player.enableAudioContext)
    return enabled(false)
  switch (info.value.contextState) {
    case 'running': return t('PlayerInfo.running')
    case 'suspended': return t('PlayerInfo.suspended')
    default: return info.value.contextState || t('PlayerInfo.inactive')
  }
})

function feature(value: boolean) {
  return value && !player.enableAudioContext ? t('PlayerInfo.needs_context') : enabled(value)
}

const normalizationStatus = computed(() => {
  if (player.normalizeVolume && player.enableAudioContext && !info.value.normalization)
    return t('PlayerInfo.no_data')
  return feature(player.normalizeVolume)
})

const features = computed(() => [
  ['AudioContext API', context.value],
  [t('Settings.volume_normalization'), normalizationStatus.value],
  [t('Effects.title'), effects.enabled && player.enableAudioContext && !info.value.sampleRate ? t('PlayerInfo.inactive') : feature(effects.enabled)],
  ...(info.value.preampDb !== undefined
    ? [
        [t('Effects.eq'), effects.eq ? effects.name : enabled(false)],
        [t('Effects.preamp'), effects.settings.auto ? `${db(info.value.preampDb)} · ${t('Effects.auto')}` : db(info.value.preampDb)],
        ...(effects.reverbOn ? [[t('Effects.reverb'), `${t(`Effects.${effects.room}`)} · ${effects.mix}%`]] : []),
        ...(effects.bassOn ? [[t('Effects.bass'), `${effects.bass}%`]] : []),
        ...(effects.widthOn ? [[t('Effects.width'), `${effects.width}%`]] : []),
        ...(effects.balanceOn ? [[t('Effects.balance'), effects.balance ? `${effects.balance < 0 ? 'L' : 'R'} ${Math.abs(effects.balance)}%` : t('Effects.center')]] : []),
      ]
    : []),
  [t('PlayerFullscreen.spectrum_visualization'), feature(player.showSpectrum)],
  ['Media Session API', 'mediaSession' in navigator ? enabled(player.enableMediaSession) : t('PlayerInfo.unsupported')],
])

const measurement = computed(() => info.value.normalization)
const limitReason = computed(() => {
  const m = measurement.value
  if (!m || m.gainDb === m.desiredDb)
    return ''
  return m.gainDb === m.headroomDb ? t('PlayerInfo.peak_limit') : t('PlayerInfo.boost_limit')
})
const loudness = computed(() => {
  const m = measurement.value
  const { targetLufs, peakDb, maxBoostDb } = normalizationLimits
  return [
    ...(m && media.value?.quality !== 5 ? [[t('PlayerInfo.measured_source'), 'MP3 320kbps']] : []),
    [t('PlayerInfo.integrated'), m ? `${m.integratedLufs.toFixed(1)} LUFS` : '—'],
    [t('PlayerInfo.peak'), m ? `${m.truePeakDb.toFixed(1)} dBTP` : '—'],
    [t('PlayerInfo.target'), `${targetLufs} LUFS`],
    [t('PlayerInfo.ceiling'), `${peakDb} dBTP`],
    [t('PlayerInfo.max_boost'), db(maxBoostDb)],
    ...(m ? [[t('PlayerInfo.desired'), db(m.desiredDb)]] : []),
    ...(m && limitReason.value ? [[limitReason.value, db(m.gainDb)]] : []),
  ]
})

const groups = computed(() => [
  { title: '', rows: playback.value },
  { title: t('PlayerInfo.features'), rows: features.value },
  { title: t('PlayerInfo.loudness'), rows: loudness.value },
])
</script>

<template>
  <div class="max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain px-5 py-4 text-sm text-gray-900 dark:text-gray-100 tabular-nums">
    <div class="flex items-center gap-3">
      <div class="min-w-0 flex-1">
        <div class="truncate font-semibold" :title="player.currentSong?.songName">
          {{ player.currentSong?.songName }}
        </div>
        <div class="truncate text-xs mt-1 text-gray-500 dark:text-gray-400">
          {{ player.currentSong?.albumName }}
        </div>
      </div>
      <div class="text-right text-xs">
        <div class="font-medium" :class="{ 'text-blue-600 dark:text-blue-400': player.isPlaying }">
          {{ status }}
        </div>
        <div class="mt-1 text-gray-500 dark:text-gray-400">
          {{ formatDuration(player.currentTime) }} / {{ formatDuration(player.duration) }}
        </div>
      </div>
    </div>
    <dl class="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-blue-50 px-3 py-2.5 text-center dark:bg-blue-500/10">
      <div>
        <dt class="text-xs text-gray-600 dark:text-gray-300">
          {{ t('PlayerInfo.applied') }}
        </dt>
        <dd class="mt-1 font-semibold text-blue-700 dark:text-blue-300">
          {{ db(info.appliedDb) }}
        </dd>
      </div>
      <div>
        <dt class="text-xs text-gray-600 dark:text-gray-300">
          {{ t('PlayerInfo.estimated') }}
        </dt>
        <dd class="mt-1 font-semibold">
          {{ measurement ? `${(measurement.integratedLufs + info.appliedDb).toFixed(1)} LUFS` : '—' }}
        </dd>
      </div>
    </dl>
    <section v-for="group in groups" :key="group.title" class="mt-4 border-t border-gray-100 pt-3 dark:border-gray-700">
      <h3 v-if="group.title" class="mb-2 font-semibold">
        {{ group.title }}
      </h3>
      <dl class="space-y-1.5">
        <div v-for="[label, value] in group.rows" :key="label" class="flex justify-between gap-3">
          <dt class="text-gray-500 dark:text-gray-400">
            {{ label }}
          </dt>
          <dd class="max-w-[60%] text-right break-words">
            {{ value }}
          </dd>
        </div>
      </dl>
    </section>
  </div>
</template>
