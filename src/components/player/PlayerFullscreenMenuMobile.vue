<script setup lang="ts">
import { usePlayerSheetDrag } from '@/composables/usePlayerSheetDrag'
import { fullscreenBackgroundOptions } from '@/constants'
import { t } from '@/i18n'
import { useEffectsStore } from '@/store/effects'
import { useMediaSourceStore } from '@/store/media-source'
import { usePlayerStore } from '@/store/player'
import { isIOS } from '@/utils/client'
import { getCoverUrl } from '@/utils/resources'

const props = defineProps<{
  playerMenuId: string
  trigger: HTMLButtonElement | null
  hasTranslation: boolean
  isPageFullscreen: boolean
  isPageFullscreenSupported: boolean
}>()
const emit = defineEmits<{
  open: []
  dialog: [type: 'effects' | 'info']
  toSong: []
  toAlbum: []
  togglePageFullscreen: []
}>()
const effects = useEffectsStore()
const mediaSource = useMediaSourceStore()
const player = usePlayerStore()
const { currentSong, immersiveModeEnabled, showTranslation, spectrumActive, enableAudioContext, fullscreenBackgroundStyle } = storeToRefs(player)
const backgroundStyleLabel = computed(() => fullscreenBackgroundOptions.find(option => option.value === fullscreenBackgroundStyle.value)?.label)
const showPlayerMenu = ref(false)
const playerMenuRef = ref<HTMLElement | null>(null)
const dragEnabled = ref(true)
const playerMenuDrag = usePlayerSheetDrag(playerMenuRef, showPlayerMenu, dragEnabled, closePlayerMenu)
const playerSubmenuTitles = {
  audioQuality: 'Settings.audio_quality',
  coverSettings: 'PlayerFullscreen.cover_style',
  backgroundStyle: 'Settings.fullscreen_player_background',
} as const
const playerSubmenu = ref<keyof typeof playerSubmenuTitles | null>(null)
const showPlayerSubmenu = computed(() => playerSubmenu.value !== null)
const playerSubmenuTitle = computed(() => playerSubmenu.value ? t(playerSubmenuTitles[playerSubmenu.value]) : '')
const playerSubmenuPanel = useTemplateRef<HTMLElement>('playerSubmenuPanel')
const playerSubmenuId = useId()
const playerSubmenuDrag = usePlayerSheetDrag(playerSubmenuPanel, showPlayerSubmenu, dragEnabled, closePlayerSubmenu)
let playerSubmenuTrigger: HTMLButtonElement | null = null
const menuCoverUrl = computed(() => {
  const song = currentSong.value
  return song ? getCoverUrl(song.albumPlatforms, '128px', song.albumCoverUrl) : ''
})

function closePlayerMenu(restoreFocus = true) {
  const wasOpen = showPlayerMenu.value
  showPlayerMenu.value = false
  playerSubmenu.value = null
  playerSubmenuTrigger = null
  if (restoreFocus && wasOpen) {
    nextTick(() => {
      if (!showPlayerMenu.value)
        props.trigger?.focus({ preventScroll: true })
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

async function openPlayerSubmenu(submenu: keyof typeof playerSubmenuTitles, event: MouseEvent) {
  playerSubmenuTrigger = event.currentTarget as HTMLButtonElement
  playerSubmenu.value = submenu
  await nextTick()
  if (playerSubmenu.value === submenu) {
    const panel = playerSubmenuPanel.value
    const selection = panel?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]:not(:disabled)')
    const target = selection ?? panel?.querySelector('button')
    target?.focus({ preventScroll: true })
  }
}

async function closePlayerSubmenu() {
  const trigger = playerSubmenuTrigger
  playerSubmenuTrigger = null
  playerSubmenu.value = null
  await nextTick()
  if (showPlayerMenu.value && !showPlayerSubmenu.value)
    trigger?.focus({ preventScroll: true })
}

function onPlayerMenuTab(event: KeyboardEvent) {
  const panel = event.currentTarget as HTMLElement
  const items = panel.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')
  if (!items.length)
    return
  const first = items[0]
  const last = items[items.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  }
  else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

defineExpose({ visible: showPlayerMenu, openPlayerMenu, closePlayerMenu })
</script>

<template>
  <Transition name="player-panel">
    <div
      v-if="currentSong && showPlayerMenu"
      class="player-sheet player-settings-sheet absolute inset-0 z-30 flex text-white"
      @click.self="closePlayerMenu()"
    >
      <div
        :id="playerMenuId"
        ref="playerMenuRef"
        role="dialog"
        :aria-modal="!showPlayerSubmenu"
        :aria-label="t('PlayerFullscreen.player_menu')"
        :inert="showPlayerSubmenu"
        class="player-sheet-panel flex min-h-0 flex-col border-t border-white/10 shadow-2xl"
        @keydown.esc.stop.prevent="closePlayerMenu()"
        @keydown.tab="onPlayerMenuTab"
      >
        <div class="player-sheet-header flex shrink-0 items-center gap-3 border-b border-white/10 p-4" v-on="playerMenuDrag">
          <button
            type="button"
            class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left hover:bg-white/5 active:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            @click="emit('toSong')"
          >
            <LazyImg class="size-14 rounded-lg" :src="menuCoverUrl" alt="" />
            <span class="min-w-0 flex-1">
              <span class="line-clamp-2 text-base font-semibold" :title="currentSong.songName">
                {{ currentSong.songName }}
              </span>
              <span v-if="currentSong.songDescription" class="line-clamp-2 mt-1 text-sm text-white/60">
                {{ currentSong.songDescription }}
              </span>
            </span>
          </button>
          <AppButton icon-only size="sm" variant="dark" :aria-label="t('AppDialog.close_dialog')" @click="closePlayerMenu()">
            <LucideX class="size-5" />
          </AppButton>
        </div>
        <div class="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
          <button type="button" class="player-menu-item" @click="closePlayerMenu(false); emit('toAlbum')">
            <LucideDisc class="size-5 shrink-0" />
            <span class="flex-1 min-w-0">
              <span class="block text-xs text-white/60">{{ t('Music.album') }}</span>
              <span class="block truncate">{{ currentSong.albumName }}</span>
            </span>
            <LucideChevronRight class="size-4 shrink-0 text-white/60" />
          </button>
          <div class="my-1 border-t border-white/15" />
          <div v-if="!isIOS()" class="flex items-center gap-3 px-3 py-3">
            <LucideVolume2 class="size-4 shrink-0" aria-hidden="true" />
            <input type="range" min="0" max="1" step="0.01" :value="player.volume" :aria-label="t('PlayerFullscreen.volume')" class="min-w-0 w-full accent-white" @input="player.setVolume(Number(($event.target as HTMLInputElement).value))">
          </div>
          <button
            type="button"
            class="player-menu-item"
            aria-haspopup="dialog"
            :disabled="!mediaSource.canPlay"
            :aria-controls="playerSubmenu === 'audioQuality' ? playerSubmenuId : undefined"
            :aria-expanded="playerSubmenu === 'audioQuality'"
            @click="openPlayerSubmenu('audioQuality', $event)"
          >
            <LucideSlidersHorizontal class="size-4 shrink-0" />
            <span class="flex-1">{{ t('Settings.audio_quality') }}</span>
            <span class="text-white/60">{{ mediaSource.qualityName(player.targetQuality) }}</span>
            <LucideChevronRight class="size-4 shrink-0 text-white/60" />
          </button>
          <button
            type="button"
            class="player-menu-item"
            aria-haspopup="dialog"
            :aria-controls="playerSubmenu === 'coverSettings' ? playerSubmenuId : undefined"
            :aria-expanded="playerSubmenu === 'coverSettings'"
            @click="openPlayerSubmenu('coverSettings', $event)"
          >
            <LucideImage class="size-4 shrink-0" />
            <span class="flex-1">{{ t('PlayerFullscreen.cover_style') }}</span>
            <LucideChevronRight class="size-4 shrink-0 text-white/60" />
          </button>
          <button
            type="button"
            class="player-menu-item"
            aria-haspopup="dialog"
            :aria-controls="playerSubmenu === 'backgroundStyle' ? playerSubmenuId : undefined"
            :aria-expanded="playerSubmenu === 'backgroundStyle'"
            @click="openPlayerSubmenu('backgroundStyle', $event)"
          >
            <LucidePalette class="size-4 shrink-0" />
            <span class="flex-1">{{ t('Settings.fullscreen_player_background') }}</span>
            <span class="text-right text-white/60">{{ backgroundStyleLabel }}</span>
            <LucideChevronRight class="size-4 shrink-0 text-white/60" />
          </button>
          <button type="button" class="player-menu-item" :disabled="!isPageFullscreenSupported" @click="emit('togglePageFullscreen'); closePlayerMenu()">
            <LucideMaximize class="size-4 shrink-0" />{{ isPageFullscreen ? t('PlayerFullscreen.exit_fullscreen') : t('PlayerFullscreen.enter_fullscreen') }}
          </button>
          <div class="my-1 border-t border-white/15" />
          <button
            type="button" class="player-menu-item"
            :aria-pressed="immersiveModeEnabled"
            @click="player.setImmersiveModeEnabled(!immersiveModeEnabled); closePlayerMenu()"
          >
            <LucideFocus class="size-4 shrink-0" />
            <span class="flex-1">{{ t('Settings.immersive_mode') }}</span>
            <LucideCheck v-if="immersiveModeEnabled" class="size-4 text-blue-400" />
          </button>
          <button
            type="button" class="player-menu-item"
            :aria-pressed="showTranslation" :disabled="!hasTranslation"
            :title="!hasTranslation ? t('PlayerFullscreen.no_translated_lyrics_for_this_song') : undefined"
            @click="player.toggleTranslation(); closePlayerMenu()"
          >
            <LucideLanguages class="size-4 shrink-0" />
            <span class="flex-1">{{ t('PlayerFullscreen.translated_lyrics') }}</span>
            <LucideCheck v-if="showTranslation" class="size-4" :class="hasTranslation ? 'text-blue-400' : 'text-white/40'" />
          </button>
          <button
            type="button" class="player-menu-item"
            :aria-pressed="spectrumActive" :disabled="!enableAudioContext"
            :title="!enableAudioContext ? t('PlayerFullscreen.enable_audio_visualization_in_settings_first') : undefined"
            @click="player.toggleSpectrum(); closePlayerMenu()"
          >
            <LucideAudioLines class="size-4 shrink-0" />
            <span class="flex-1">{{ t('PlayerFullscreen.spectrum_visualization') }}</span>
            <LucideCheck v-if="spectrumActive" class="size-4 text-blue-400" />
          </button>
          <div class="my-1 border-t border-white/15" />
          <button type="button" class="player-menu-item" aria-haspopup="dialog" @click="openPlayerDialog('effects')">
            <LucideSlidersHorizontal class="size-4 shrink-0" />
            <span class="flex-1">{{ t('Effects.title') }}</span>
            <LucideCheck v-if="enableAudioContext && effects.enabled" class="size-4 text-blue-400" />
          </button>
          <button type="button" class="player-menu-item" aria-haspopup="dialog" @click="openPlayerDialog('info')">
            <LucideInfo class="size-4 shrink-0" />
            <span class="flex-1">{{ t('PlayerInfo.title') }}</span>
          </button>
        </div>
      </div>
      <Transition name="player-panel">
        <div v-if="showPlayerSubmenu" class="player-sheet player-submenu-sheet absolute inset-0 flex" @click.self="closePlayerSubmenu">
          <div
            :id="playerSubmenuId"
            ref="playerSubmenuPanel"
            role="dialog"
            aria-modal="true"
            :aria-label="playerSubmenuTitle"
            class="player-sheet-panel flex min-h-0 flex-col border-t border-white/10 shadow-2xl"
            @keydown.esc.stop.prevent="closePlayerSubmenu"
            @keydown.tab="onPlayerMenuTab"
          >
            <div class="player-sheet-header flex shrink-0 items-center gap-2 border-b border-white/10 px-3 py-2" v-on="playerSubmenuDrag">
              <AppButton icon-only size="sm" variant="dark" :aria-label="t('Header.go_back')" @click="closePlayerSubmenu">
                <LucideChevronLeft class="size-5" />
              </AppButton>
              <h2 class="font-semibold">
                {{ playerSubmenuTitle }}
              </h2>
            </div>
            <div v-if="playerSubmenu === 'audioQuality'" class="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
              <button
                v-for="option in mediaSource.playerQualityOptions" :key="option.value"
                type="button" class="player-menu-item"
                :aria-pressed="player.targetQuality === option.value"
                :disabled="!player.availableQualities.has(option.value)"
                @click="player.switchQuality(option.value); closePlayerSubmenu()"
              >
                <span class="flex-1">{{ option.label }} <span class="text-xs text-white/60">{{ option.description }}</span></span>
                <LucideCheck v-if="player.targetQuality === option.value" class="size-4 text-blue-400" />
              </button>
            </div>
            <div v-else-if="playerSubmenu === 'backgroundStyle'" class="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
              <button
                v-for="option in fullscreenBackgroundOptions" :key="option.value"
                type="button" class="player-menu-item"
                :aria-pressed="fullscreenBackgroundStyle === option.value"
                @click="fullscreenBackgroundStyle = option.value"
              >
                <span class="flex-1">{{ option.label }}</span>
                <LucideCheck v-if="fullscreenBackgroundStyle === option.value" class="size-4 shrink-0 text-blue-400" />
              </button>
            </div>
            <div v-else class="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
              <PlayerCoverOptions />
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<style scoped>
.player-settings-sheet.player-panel-leave-active,
.player-submenu-sheet.player-panel-leave-active {
  pointer-events: none;
}

@media (max-width: 767px) {
  .player-settings-sheet > .player-submenu-sheet > .player-sheet-panel {
    height: auto;
  }

  :deep(.player-menu-item) { min-height: 44px; }
}
</style>

<style scoped src="./player-menu.css"></style>

<style scoped src="./player-panels.css"></style>
