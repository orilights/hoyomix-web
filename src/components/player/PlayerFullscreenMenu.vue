<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { usePlayerPopupKeyboard } from '@/composables/usePlayerPopupKeyboard'
import { fullscreenBackgroundOptions } from '@/constants'
import { t } from '@/i18n'
import { useEffectsStore } from '@/store/effects'
import { usePlayerStore } from '@/store/player'
import { getSleepTimerLabel } from '@/utils/sleep-timer'

defineProps<{ hasTranslation: boolean }>()
const emit = defineEmits<{ open: [], sleep: [], dialog: [type: 'effects' | 'info'] }>()
const showCoverViewport = defineModel<boolean>('showCoverViewport', { required: true })
const effects = useEffectsStore()
const player = usePlayerStore()
const { showFullscreenLyrics, immersiveModeEnabled, showTranslation, spectrumActive, enableAudioContext, fullscreenBackgroundStyle } = storeToRefs(player)
const sleepTimerLabel = computed(() => getSleepTimerLabel(player.sleepTimer, player.sleepTimerNow))
const showPlayerMenu = ref(false)
const playerMenuRef = ref<HTMLElement | null>(null)
const playerMenuTriggerRef = ref<HTMLButtonElement | null>(null)
const playerMenuId = useId()
const playerSubmenuTitles = {
  coverSettings: 'PlayerFullscreen.cover_style',
  backgroundStyle: 'Settings.fullscreen_player_background',
} as const
const desktopSubmenu = ref<'coverSettings' | 'backgroundStyle' | null>(null)
const desktopSubmenuPanel = useTemplateRef<HTMLElement>('desktopSubmenuPanel')
const desktopSubmenuId = useId()
const desktopSubmenuTop = ref(0)
let desktopSubmenuTrigger: HTMLButtonElement | null = null
const isLocalDev = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)

function closePlayerMenu(restoreFocus = false) {
  const wasOpen = showPlayerMenu.value
  showPlayerMenu.value = false
  closeDesktopSubmenu()
  if (restoreFocus && wasOpen) {
    nextTick(() => {
      if (!showPlayerMenu.value)
        playerMenuTriggerRef.value?.focus({ preventScroll: true })
    })
  }
}

function openPlayerDialog(dialog: 'effects' | 'info') {
  closePlayerMenu(true)
  emit('dialog', dialog)
}

async function openPlayerMenu() {
  emit('open')
  showPlayerMenu.value = true
  await nextTick()
  if (showPlayerMenu.value)
    playerMenuRef.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
}

function togglePlayerMenu() {
  if (showPlayerMenu.value)
    closePlayerMenu(false)
  else
    openPlayerMenu()
}

async function openDesktopSubmenu(submenu: NonNullable<typeof desktopSubmenu.value>, event: MouseEvent | PointerEvent | KeyboardEvent) {
  if (event.type === 'pointerenter' && (event as PointerEvent).pointerType !== 'mouse')
    return

  const trigger = event.currentTarget as HTMLButtonElement
  const menu = playerMenuRef.value
  if (!menu)
    return

  if (desktopSubmenu.value !== submenu && desktopSubmenuPanel.value?.contains(document.activeElement))
    trigger.focus({ preventScroll: true })
  desktopSubmenuTop.value = Math.max(0, trigger.getBoundingClientRect().top - menu.getBoundingClientRect().top)
  desktopSubmenu.value = submenu
  desktopSubmenuTrigger = trigger

  if (event.type !== 'pointerenter') {
    await nextTick()
    if (desktopSubmenu.value === submenu)
      desktopSubmenuPanel.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
  }
}

function closeDesktopSubmenu(restoreFocus = false) {
  if (restoreFocus)
    desktopSubmenuTrigger?.focus({ preventScroll: true })
  desktopSubmenu.value = null
  desktopSubmenuTrigger = null
}

function onDesktopMenuPointerOver(event: PointerEvent) {
  if (!desktopSubmenu.value || event.pointerType !== 'mouse' || !(event.target instanceof Element))
    return

  if (event.target.closest('button:not([aria-haspopup="menu"])'))
    closeDesktopSubmenu(desktopSubmenuPanel.value?.contains(document.activeElement))
}

function onDesktopMenuPointerLeave(event: PointerEvent) {
  if (event.pointerType === 'mouse' && !desktopSubmenuPanel.value?.contains(document.activeElement))
    closeDesktopSubmenu()
}

useEventListener(document, 'pointerdown', (event) => {
  if (showPlayerMenu.value && !playerMenuRef.value?.contains(event.target as Node) && !desktopSubmenuPanel.value?.contains(event.target as Node) && !playerMenuTriggerRef.value?.contains(event.target as Node))
    closePlayerMenu()
})
usePlayerPopupKeyboard(playerMenuRef, () => closePlayerMenu(true), {
  panel: desktopSubmenuPanel,
  close: () => closeDesktopSubmenu(true),
})

defineExpose({ visible: showPlayerMenu, closePlayerMenu })
</script>

<template>
  <button
    ref="playerMenuTriggerRef"
    type="button"
    class="size-10 inline-flex items-center justify-center text-white/80 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
    :class="{ 'bg-white/10': showPlayerMenu }"
    :aria-label="t('PlayerFullscreen.player_menu')"
    aria-haspopup="menu"
    :aria-expanded="showPlayerMenu"
    :aria-controls="showPlayerMenu ? playerMenuId : undefined"
    @click="togglePlayerMenu"
    @keydown.down.prevent="!showPlayerMenu && togglePlayerMenu()"
  >
    <LucideEllipsis class="size-5" />
  </button>
  <Transition name="player-menu">
    <div
      v-if="showPlayerMenu"
      class="absolute right-0 top-full mt-2 origin-top-right"
      @pointerleave="onDesktopMenuPointerLeave"
    >
      <div
        :id="playerMenuId"
        ref="playerMenuRef"
        role="menu"
        :aria-label="t('PlayerFullscreen.player_settings')"
        class="player-popup-menu desktop-player-menu overflow-y-auto"
        @pointerover="onDesktopMenuPointerOver"
        @click="closePlayerMenu()"
      >
        <button type="button" role="menuitem" class="player-menu-item" @click="emit('sleep')">
          <LucideTimer class="size-4 shrink-0" />
          <span class="flex-1">{{ t('sleep_timer.sleep_timer') }}</span>
          <span v-if="player.sleepTimer.status !== 'off'" class="text-xs text-blue-400">{{ sleepTimerLabel }}</span>
        </button>
        <div class="my-1 border-t border-white/15" />
        <button
          type="button" role="menuitem" class="player-menu-item"
          aria-haspopup="menu"
          :aria-controls="desktopSubmenu === 'coverSettings' ? `${desktopSubmenuId}-coverSettings` : undefined"
          :aria-expanded="desktopSubmenu === 'coverSettings'"
          @pointerenter="openDesktopSubmenu('coverSettings', $event)"
          @click.stop="openDesktopSubmenu('coverSettings', $event)"
          @keydown.left.prevent="openDesktopSubmenu('coverSettings', $event)"
        >
          <LucideImage class="size-4 shrink-0" />
          <span class="flex-1">{{ t('PlayerFullscreen.cover_style') }}</span>
          <LucideChevronRight class="size-4 shrink-0 text-white/60" />
        </button>
        <button
          type="button" role="menuitem" class="player-menu-item"
          aria-haspopup="menu"
          :aria-controls="desktopSubmenu === 'backgroundStyle' ? `${desktopSubmenuId}-backgroundStyle` : undefined"
          :aria-expanded="desktopSubmenu === 'backgroundStyle'"
          @pointerenter="openDesktopSubmenu('backgroundStyle', $event)"
          @click.stop="openDesktopSubmenu('backgroundStyle', $event)"
          @keydown.left.prevent="openDesktopSubmenu('backgroundStyle', $event)"
        >
          <LucidePalette class="size-4 shrink-0" />
          <span class="flex-1">{{ t('Settings.fullscreen_player_background') }}</span>
          <LucideChevronRight class="size-4 shrink-0 text-white/60" />
        </button>
        <div class="my-1 border-t border-white/15" />
        <button
          type="button" role="menuitemcheckbox" class="player-menu-item"
          :aria-checked="immersiveModeEnabled"
          @click="player.setImmersiveModeEnabled(!immersiveModeEnabled)"
        >
          <LucideFocus class="size-4 shrink-0" />
          <span class="flex-1">{{ t('Settings.immersive_mode') }}</span>
          <LucideCheck v-if="immersiveModeEnabled" class="size-4 text-blue-400" />
        </button>
        <button
          type="button" role="menuitemcheckbox" class="player-menu-item"
          :aria-checked="showFullscreenLyrics"
          @click="player.toggleFullscreenLyrics()"
        >
          <LucideScrollText class="size-4 shrink-0" />
          <span class="flex-1">{{ t('PlayerFullscreen.show_lyrics') }}</span>
          <LucideCheck v-if="showFullscreenLyrics" class="size-4 text-blue-400" />
        </button>
        <button
          type="button" role="menuitemcheckbox" class="player-menu-item"
          :aria-checked="showTranslation" :disabled="!hasTranslation"
          :title="!hasTranslation ? t('PlayerFullscreen.no_translated_lyrics_for_this_song') : undefined"
          @click="player.toggleTranslation()"
        >
          <LucideLanguages class="size-4 shrink-0" />
          <span class="flex-1">{{ t('PlayerFullscreen.translated_lyrics') }}</span>
          <LucideCheck v-if="showTranslation" class="size-4" :class="hasTranslation ? 'text-blue-400' : 'text-white/40'" />
        </button>
        <button
          type="button" role="menuitemcheckbox" class="player-menu-item"
          :aria-checked="spectrumActive" :disabled="!enableAudioContext"
          :title="!enableAudioContext ? t('PlayerFullscreen.enable_audio_visualization_in_settings_first') : undefined"
          @click="player.toggleSpectrum()"
        >
          <LucideAudioLines class="size-4 shrink-0" />
          <span class="flex-1">{{ t('PlayerFullscreen.spectrum_visualization') }}</span>
          <LucideCheck v-if="spectrumActive" class="size-4 text-blue-400" />
        </button>
        <div class="my-1 border-t border-white/15" />
        <button type="button" role="menuitem" class="player-menu-item" aria-haspopup="dialog" @click="openPlayerDialog('effects')">
          <LucideSlidersHorizontal class="size-4 shrink-0" />
          <span class="flex-1">{{ t('Effects.title') }}</span>
          <LucideCheck v-if="enableAudioContext && effects.enabled" class="size-4 text-blue-400" />
        </button>
        <button type="button" role="menuitem" class="player-menu-item" aria-haspopup="dialog" @click="openPlayerDialog('info')">
          <LucideInfo class="size-4 shrink-0" />
          <span class="flex-1">{{ t('PlayerInfo.title') }}</span>
        </button>
      </div>
      <Transition name="desktop-submenu" @before-leave="el => el.setAttribute('inert', '')">
        <div
          v-if="desktopSubmenu"
          :id="`${desktopSubmenuId}-${desktopSubmenu}`"
          :key="desktopSubmenu"
          ref="desktopSubmenuPanel"
          role="menu"
          :aria-label="t(playerSubmenuTitles[desktopSubmenu])"
          class="player-popup-menu desktop-player-menu desktop-player-submenu absolute right-full overflow-y-auto"
          :style="{ '--submenu-anchor-top': `${desktopSubmenuTop}px` }"
        >
          <PlayerCoverOptions v-if="desktopSubmenu === 'coverSettings'" menu />
          <template v-else>
            <button
              v-for="option in fullscreenBackgroundOptions" :key="option.value"
              type="button" role="menuitemradio" class="player-menu-item"
              :aria-checked="fullscreenBackgroundStyle === option.value"
              @click="fullscreenBackgroundStyle = option.value"
            >
              <span class="flex-1">{{ option.label }}</span>
              <LucideCheck v-if="fullscreenBackgroundStyle === option.value" class="size-4 shrink-0 text-blue-400" />
            </button>
            <button
              v-if="isLocalDev && fullscreenBackgroundStyle === 'blurred-cover'"
              type="button" role="menuitemcheckbox" class="player-menu-item"
              :aria-checked="showCoverViewport"
              @click="showCoverViewport = !showCoverViewport"
            >
              <span class="flex-1">{{ t('PlayerFullscreen.background_animation_debug') }}</span>
              <LucideCheck v-if="showCoverViewport" class="size-4 shrink-0 text-blue-400" />
            </button>
          </template>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<style scoped>
.desktop-player-menu {
  max-height: calc(100dvh - 96px);
}

.desktop-player-submenu {
  --submenu-top: min(var(--submenu-anchor-top), max(0px, 100dvh - 240px));
  top: var(--submenu-top);
  max-height: calc(100dvh - 96px - var(--submenu-top));
}

.desktop-submenu-enter-active {
  transition: opacity 180ms ease, transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.desktop-submenu-leave-active {
  transition: opacity 120ms ease, transform 120ms ease;
  pointer-events: none;
}

.desktop-submenu-enter-from,
.desktop-submenu-leave-to {
  opacity: 0;
  transform: translateX(6px);
}

@media (prefers-reduced-motion: reduce) {
  .desktop-submenu-enter-active,
  .desktop-submenu-leave-active {
    transition: none;
    transform: none;
  }
}
</style>

<style scoped src="./player-menu.css"></style>

<style scoped src="./player-panels.css"></style>
