<script setup lang="ts">
import { fullscreenCoverOptions } from '@/constants'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'

defineProps<{ menu?: boolean }>()
const emit = defineEmits<{ select: [] }>()

const player = usePlayerStore()
const { fullscreenCoverShape, effectiveCoverRotation, effectiveCoverBorder, fullscreenCoverRotation, fullscreenCoverBorder } = storeToRefs(player)
const canCustomizeCover = computed(() => fullscreenCoverShape.value === 'circle')
</script>

<template>
  <div role="group" :aria-label="t('PlayerFullscreen.cover_style')">
    <div v-if="menu" class="px-3 py-1.5 text-xs text-white/60" aria-hidden="true">
      {{ t('PlayerFullscreen.cover_style') }}
    </div>
    <button
      v-for="{ value: shape, label } in fullscreenCoverOptions" :key="shape"
      type="button" class="player-menu-item"
      :role="menu ? 'menuitemradio' : undefined"
      :aria-checked="menu ? fullscreenCoverShape === shape : undefined"
      :aria-pressed="menu ? undefined : fullscreenCoverShape === shape"
      @click="player.setFullscreenCoverShape(shape); emit('select')"
    >
      <span class="flex-1">{{ label }}</span>
      <LucideCheck v-if="fullscreenCoverShape === shape" class="size-4 shrink-0 text-blue-400" />
    </button>
  </div>
  <div class="my-1 border-t border-white/15" />
  <button
    type="button" class="player-menu-item"
    :role="menu ? 'menuitemcheckbox' : undefined"
    :aria-checked="menu ? effectiveCoverRotation : undefined"
    :aria-pressed="menu ? undefined : effectiveCoverRotation"
    :disabled="!canCustomizeCover"
    @click="fullscreenCoverRotation = !fullscreenCoverRotation; emit('select')"
  >
    <span class="flex-1">{{ t('Settings.rotate_cover_during_playback') }}</span>
    <LucideCheck v-if="effectiveCoverRotation" class="size-4 shrink-0" :class="canCustomizeCover ? 'text-blue-400' : 'text-white/40'" />
  </button>
  <button
    type="button" class="player-menu-item"
    :role="menu ? 'menuitemcheckbox' : undefined"
    :aria-checked="menu ? effectiveCoverBorder : undefined"
    :aria-pressed="menu ? undefined : effectiveCoverBorder"
    :disabled="!canCustomizeCover"
    @click="fullscreenCoverBorder = !fullscreenCoverBorder; emit('select')"
  >
    <span class="flex-1">{{ t('Settings.cover_border') }}</span>
    <LucideCheck v-if="effectiveCoverBorder" class="size-4 shrink-0" :class="canCustomizeCover ? 'text-blue-400' : 'text-white/40'" />
  </button>
</template>
