<script setup lang="ts">
import { Church, House, Landmark, Mic, Sparkles, Theater } from '@lucide/vue'
import { useMediaQuery } from '@vueuse/core'
import { t } from '@/i18n'
import { useEffectsStore } from '@/store/effects'
import { usePlayerStore } from '@/store/player'
import { bands, measureEffects } from '@/utils/audio-effects'
import { getAudioPlayer } from '@/utils/player'
import { rooms } from '@/utils/reverb'

const visible = defineModel<boolean>({ required: true })
const player = usePlayerStore()
const effects = useEffectsStore()
const mobile = useMediaQuery('(max-width: 767px)')
const tabs = ['eq', 'enhance', 'reverb'] as const
const tab = ref<typeof tabs[number]>('eq')
const roomIcons = { studio: Mic, room: House, hall: Landmark, theatre: Theater, church: Church, ethereal: Sparkles }
const modules = ['bass', 'width', 'balance'] as const
const gradient = useId()
const sampleRate = ref<number>()
watch([visible, () => player.isPlaying], () => {
  if (visible.value)
    sampleRate.value = getAudioPlayer().getPlaybackInfo().sampleRate
}, { immediate: true })
const response = computed(() => measureEffects(effects.settings, sampleRate.value))
const limit = computed(() => Math.max(12, Math.ceil(Math.max(...response.value.curve.map(Math.abs)))))
const points = computed(() => {
  const curve = response.value.curve
  const scale = 44 / limit.value
  return Array.from(curve, (value, i) => `${i},${(50 - value * scale).toFixed(2)}`).join(' ')
})

function numberValue(event: Event) {
  return Number((event.target as HTMLInputElement).value)
}

function setBand(index: number, value: number) {
  if (effects.settings.gains[index] !== value)
    effects.edit().gains[index] = value
}

// 触屏上的原生 range 不一定派发 dblclick，排除拖动后单独识别双击。
let touchStart: PointerEvent | undefined
let lastTap: PointerEvent | undefined
function onBandRelease(event: PointerEvent, index: number) {
  if (event.pointerType !== 'touch' || !touchStart)
    return
  if (Math.abs(event.clientY - touchStart.clientY) > 8 || event.timeStamp - touchStart.timeStamp > 300) {
    lastTap = undefined
    return
  }
  if (lastTap && lastTap.target === event.target && event.timeStamp - lastTap.timeStamp < 320 && Math.abs(lastTap.clientY - event.clientY) < 16) {
    setBand(index, 0)
    lastTap = undefined
  }
  else {
    lastTap = event
  }
}

function formatBalance(value: number) {
  return value ? `${value < 0 ? 'L' : 'R'} ${Math.abs(value)}%` : t('Effects.center')
}
</script>

<template>
  <AppDialog v-model="visible" :bottom="mobile" size="xl">
    <template #title>
      <span class="flex items-center gap-4">
        {{ t('Effects.title') }}
        <EffectSwitch v-if="player.enableAudioContext" v-model="effects.enabled" :label="t('Effects.title')" />
      </span>
    </template>
    <div class="max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain px-3 py-4 text-sm text-gray-900 tabular-nums sm:px-6 dark:text-gray-100">
      <p v-if="!player.enableAudioContext">
        {{ t('Effects.unavailable') }}
      </p>
      <template v-else>
        <div class="mb-4 flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-white/8">
          <button
            v-for="key in tabs" :key="key" :aria-pressed="tab === key"
            class="flex-1 cursor-pointer rounded-lg py-2 text-xs font-medium sm:text-sm"
            :class="tab === key ? 'bg-white shadow-sm text-blue-600 dark:bg-gray-700 dark:text-blue-300' : 'text-gray-500 dark:text-gray-400'"
            @click="tab = key"
          >
            {{ t(`Effects.${key}`) }}
          </button>
        </div>
        <div v-if="tab === 'eq'">
          <div class="flex items-center gap-2">
            <EffectSwitch v-model="effects.eq" :label="t('Effects.eq')" />
            <EqualizerPresets />
          </div>
          <div class="relative my-4 h-22 overflow-hidden rounded-xl bg-blue-50 sm:h-28 dark:bg-blue-400/8" aria-hidden="true">
            <div class="absolute inset-y-0 left-0 flex flex-col justify-between px-1.5 text-[10px] text-blue-800 dark:text-blue-200">
              <span>+{{ limit }}</span>
              <span>dB</span>
              <span>−{{ limit }}</span>
            </div>
            <svg viewBox="0 0 512 100" preserveAspectRatio="none" class="ml-7 h-full w-[calc(100%-1.75rem)] text-blue-500 dark:text-blue-400">
              <defs>
                <linearGradient :id="gradient" x1="0" x2="0" y1="0" y2="1">
                  <stop stop-color="currentColor" stop-opacity=".25" />
                  <stop offset="1" stop-color="currentColor" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 50H512" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="4 4" />
              <path v-for="i in 9" :key="i" :d="`M${i * 51.2} 0v100`" stroke="currentColor" stroke-opacity=".1" />
              <polygon :points="`0,100 ${points} 512,100`" :fill="`url(#${gradient})`" />
              <polyline :points="points" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
            </svg>
          </div>
          <div class="grid grid-cols-10 text-center text-[11px] sm:text-sm" :class="{ 'opacity-45': !effects.eq }">
            <label v-for="(hz, i) in bands" :key="hz" class="min-w-0">
              <span class="font-medium text-blue-600 dark:text-blue-300">{{ effects.settings.gains[i] }}</span>
              <span class="band" :style="{ '--gain': effects.settings.gains[i] }">
                <input
                  type="range" min="-12" max="12" step="0.5" :value="effects.settings.gains[i]" :disabled="!effects.eq"
                  :aria-label="`${hz} Hz`" :aria-valuetext="`${effects.settings.gains[i]} dB`"
                  aria-orientation="vertical" @pointerdown="touchStart = $event" @pointerup="onBandRelease($event, i)"
                  @input="setBand(i, numberValue($event))" @dblclick="setBand(i, 0)"
                >
              </span>
              {{ hz >= 1000 ? `${hz / 1000}k` : hz }}
            </label>
          </div>
        </div>
        <div v-else-if="tab === 'enhance'" class="divide-y divide-gray-200 dark:divide-gray-700">
          <section v-for="key in modules" :key="key" class="py-4">
            <div class="flex items-center gap-3">
              <span class="flex-1 font-medium">{{ t(`Effects.${key}`) }}</span>
              <span>{{ key === 'balance' ? formatBalance(effects.balance) : `${effects[key]}%` }}</span>
              <EffectSwitch v-model="effects[`${key}On`]" :label="t(`Effects.${key}`)" />
            </div>
            <input
              v-model.number="effects[key]" :aria-label="t(`Effects.${key}`)" :disabled="!effects[`${key}On`]"
              type="range" :min="key === 'balance' ? -100 : 0" :max="key === 'width' ? 150 : 100"
              class="mt-2 h-8 w-full cursor-pointer accent-blue-500"
              @dblclick="effects[key] = key === 'width' ? 100 : 0"
            >
            <div class="relative flex justify-between text-xs text-gray-500 dark:text-gray-400">
              <template v-if="key === 'width'">
                <span>{{ t('Effects.mono') }}</span>
                <span class="absolute left-2/3 -translate-x-1/2">{{ t('Effects.original') }}</span>
                <span>{{ t('Effects.wide') }}</span>
              </template>
              <template v-else>
                <span>{{ key === 'balance' ? 'L' : '0%' }}</span>
                <span>{{ key === 'balance' ? 'R' : '100%' }}</span>
              </template>
            </div>
          </section>
        </div>
        <section v-else class="space-y-5 py-2">
          <div class="flex items-center justify-between">
            <span class="font-medium">{{ t('Effects.reverb') }}</span>
            <EffectSwitch v-model="effects.reverbOn" :label="t('Effects.reverb')" />
          </div>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            <button
              v-for="(room, key) in rooms" :key="key" type="button"
              :aria-pressed="effects.room === key" :disabled="!effects.reverbOn"
              class="flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-3 transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:py-4"
              :class="effects.room === key
                ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'border-gray-200 dark:border-gray-700 enabled:hover:border-blue-400'"
              @click="effects.room = key"
            >
              <component :is="roomIcons[key]" class="mb-1 size-5" />
              <span class="font-medium">{{ t(`Effects.${key}`) }}</span>
              <span class="text-xs opacity-75">{{ t('Effects.decay') }} {{ room.decay }} s</span>
            </button>
          </div>
          <label class="block">
            <span class="flex items-center justify-between">
              <span class="font-medium">{{ t('Effects.mix') }}</span>
              <span>{{ effects.mix }}%</span>
            </span>
            <input
              v-model.number="effects.mix" type="range" min="0" max="100" step="1"
              :aria-label="t('Effects.mix')" :aria-valuetext="`${effects.mix}%`" :disabled="!effects.reverbOn"
              class="mt-2 h-8 w-full cursor-pointer accent-blue-500 disabled:cursor-not-allowed"
            >
          </label>
        </section>
        <div class="mt-4 flex flex-wrap items-center gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
          <span>{{ t('Effects.preamp') }}</span>
          <input
            type="range" :min="Math.min(-12, response.preamp)" max="6" :step="effects.settings.auto ? 0.1 : 0.5" :value="response.preamp" :aria-label="t('Effects.preamp')"
            class="order-last h-7 w-full cursor-pointer accent-blue-500 sm:order-none sm:flex-1"
            :disabled="effects.settings.auto" @input="effects.edit().preamp = numberValue($event)"
          >
          <span class="ml-auto">{{ response.preamp.toFixed(1) }} dB</span>
          <label class="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" class="size-4 accent-blue-500" :checked="effects.settings.auto" @change="effects.edit().auto = !effects.settings.auto">
            {{ t('Effects.auto') }}
          </label>
        </div>
      </template>
    </div>
  </AppDialog>
</template>

<style scoped>
.band {
  --length: clamp(112px, 22dvh, 188px);
  display: block;
  position: relative;
  margin: 8px 0;
  height: var(--length);
}
.band::before {
  content: '';
  position: absolute;
  inset: 7px calc(50% - 2px);
  border-radius: 4px;
  background: linear-gradient(to top, #94a3b84d 0 min(50%, calc(50% + var(--gain) * 100% / 24)), #3b82f6 0 max(50%, calc(50% + var(--gain) * 100% / 24)), #94a3b84d 0);
}
.band input {
  position: absolute;
  appearance: none;
  background: transparent;
  transform: translate(-50%, -50%) rotate(-90deg);
  left: 50%;
  top: 50%;
  width: var(--length);
  height: clamp(24px, 9vw, 44px);
  cursor: pointer;
  touch-action: none;
}
.band input::-webkit-slider-thumb {
  appearance: none;
  width: 15px;
  height: 15px;
  border: 2px solid white;
  border-radius: 50%;
  background: #3b82f6;
  box-shadow: 0 1px 5px #1e40af55;
}
.band input::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border: 2px solid white;
  border-radius: 50%;
  background: #3b82f6;
}
</style>
