<script setup lang="ts">
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'

defineProps<{ menu?: boolean }>()
const emit = defineEmits<{ select: [] }>()

const player = usePlayerStore()
const { fullscreenCoverShape, fullscreenCoverRotation, fullscreenCoverBorder } = storeToRefs(player)
const isRoundCover = computed(() => fullscreenCoverShape.value === 'circle')
</script>

<template>
  <div role="group" :aria-label="t('PlayerFullscreen.cover_shape')">
    <div class="px-3 py-1.5 text-xs text-white/60" aria-hidden="true">
      {{ t('PlayerFullscreen.cover_shape') }}
    </div>
    <button
      v-for="shape in (['square', 'circle'] as const)" :key="shape"
      type="button" class="player-menu-item"
      :role="menu ? 'menuitemradio' : undefined"
      :aria-checked="menu ? fullscreenCoverShape === shape : undefined"
      :aria-pressed="menu ? undefined : fullscreenCoverShape === shape"
      @click="player.setFullscreenCoverShape(shape); emit('select')"
    >
      <span class="flex-1">{{ t(shape === 'square' ? 'Settings.square' : 'Settings.circle') }}</span>
      <LucideCheck v-if="fullscreenCoverShape === shape" class="size-4 shrink-0 text-blue-400" />
    </button>
  </div>
  <div class="my-1 border-t border-white/15" />
  <button
    type="button" class="player-menu-item"
    :role="menu ? 'menuitemcheckbox' : undefined"
    :aria-checked="menu ? fullscreenCoverRotation : undefined"
    :aria-pressed="menu ? undefined : fullscreenCoverRotation"
    :disabled="!isRoundCover"
    @click="fullscreenCoverRotation = !fullscreenCoverRotation; emit('select')"
  >
    <span class="flex-1">{{ t('Settings.rotate_cover_during_playback') }}</span>
    <LucideCheck v-if="fullscreenCoverRotation" class="size-4 shrink-0" :class="isRoundCover ? 'text-blue-400' : 'text-white/40'" />
  </button>
  <button
    type="button" class="player-menu-item"
    :role="menu ? 'menuitemcheckbox' : undefined"
    :aria-checked="menu ? fullscreenCoverBorder : undefined"
    :aria-pressed="menu ? undefined : fullscreenCoverBorder"
    :disabled="!isRoundCover"
    @click="fullscreenCoverBorder = !fullscreenCoverBorder; emit('select')"
  >
    <span class="flex-1">{{ t('Settings.cover_border') }}</span>
    <LucideCheck v-if="fullscreenCoverBorder" class="size-4 shrink-0" :class="isRoundCover ? 'text-blue-400' : 'text-white/40'" />
  </button>
</template>
