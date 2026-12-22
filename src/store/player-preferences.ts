import type { AudioQuality, FullscreenBackgroundStyle, FullscreenCoverShape, LyricsSource, MobileFullscreenLayout, PlayerBarTheme, SongListPlayBehavior, SongQueueAddBehavior } from '@/types/player'
import { defaultLyricsDisplay, fullscreenBackgroundOptions, fullscreenCoverOptions, lyricsFontWeightRange } from '@/constants'
import { normalizeSleepTimerPreferences } from '@/utils/sleep-timer'
import { createSpectrumSettings, normalizeSpectrumSettings } from '@/utils/spectrum'

export function createPlayerPreferences() {
  return {
    songListPlayBehavior: 'ask' as SongListPlayBehavior,
    songQueueAddBehavior: 'ask' as SongQueueAddBehavior,
    volume: 0.8,
    qualityLevel: null as AudioQuality | null,
    // 旧版保存的是 ID，首次拿到有效配置后迁移并移除此字段。
    quality: undefined as number | null | undefined,
    showSpectrum: false,
    spectrumSettings: createSpectrumSettings(),
    enableAudioContext: true,
    normalizeVolume: true,
    enableMediaSession: true,
    showTranslation: true,
    showFullscreenLyrics: true,
    ...defaultLyricsDisplay,
    lyricsSource: 'ncm' as LyricsSource,
    useWordLyrics: true,
    playerBarTheme: 'dark' as PlayerBarTheme,
    mobileFullscreenLayout: 'cover' as MobileFullscreenLayout,
    fullscreenBackgroundStyle: 'default' as FullscreenBackgroundStyle,
    fullscreenCoverShape: 'square' as FullscreenCoverShape,
    fullscreenCoverRotation: true,
    fullscreenCoverBorder: true,
    immersiveModeEnabled: true,
    sleepTimerPreferences: normalizeSleepTimerPreferences(),
  }
}

type PlayerPreferences = ReturnType<typeof createPlayerPreferences>

export const playerPreferenceKeys = [
  'songListPlayBehavior',
  'songQueueAddBehavior',
  'volume',
  'qualityLevel',
  'quality',
  'showSpectrum',
  'spectrumSettings',
  'enableAudioContext',
  'normalizeVolume',
  'enableMediaSession',
  'showTranslation',
  'showFullscreenLyrics',
  'lyricsOffset',
  'lyricsFontSize',
  'lyricsFontWeight',
  'lyricsPerspective',
  'lyricsSource',
  'useWordLyrics',
  'playerBarTheme',
  'mobileFullscreenLayout',
  'fullscreenBackgroundStyle',
  'fullscreenCoverShape',
  'fullscreenCoverRotation',
  'fullscreenCoverBorder',
  'immersiveModeEnabled',
  'sleepTimerPreferences',
] satisfies (keyof PlayerPreferences)[]

export function normalizePlayerPreferences(store: PlayerPreferences) {
  store.sleepTimerPreferences = normalizeSleepTimerPreferences(store.sleepTimerPreferences ?? {})
  if (typeof store.enableMediaSession !== 'boolean')
    store.enableMediaSession = true
  if (!['ask', 'replace', 'insert-next'].includes(store.songListPlayBehavior))
    store.songListPlayBehavior = 'ask'
  if (!['ask', 'insert-next', 'append'].includes(store.songQueueAddBehavior))
    store.songQueueAddBehavior = 'ask'
  store.spectrumSettings = normalizeSpectrumSettings(store.spectrumSettings ?? {})
  if (!['follow', 'dark'].includes(store.playerBarTheme))
    store.playerBarTheme = 'dark'
  if (store.mobileFullscreenLayout !== 'lyrics' && store.mobileFullscreenLayout !== 'cover')
    store.mobileFullscreenLayout = 'cover'
  if (!fullscreenBackgroundOptions.some(option => option.value === store.fullscreenBackgroundStyle))
    store.fullscreenBackgroundStyle = 'default'
  if (!fullscreenCoverOptions.some(option => option.value === store.fullscreenCoverShape))
    store.fullscreenCoverShape = 'square'
  if (typeof store.fullscreenCoverRotation !== 'boolean')
    store.fullscreenCoverRotation = false
  if (typeof store.fullscreenCoverBorder !== 'boolean')
    store.fullscreenCoverBorder = false
  if (typeof store.immersiveModeEnabled !== 'boolean')
    store.immersiveModeEnabled = true
  if (typeof store.useWordLyrics !== 'boolean')
    store.useWordLyrics = true
  if (typeof store.showFullscreenLyrics !== 'boolean')
    store.showFullscreenLyrics = true
  const { min, max, step } = lyricsFontWeightRange
  const weight = store.lyricsFontWeight
  if (typeof weight !== 'number' || weight < min || weight > max || (weight - min) % step !== 0)
    store.lyricsFontWeight = defaultLyricsDisplay.lyricsFontWeight
  if (!Number.isFinite(store.lyricsOffset))
    store.lyricsOffset = defaultLyricsDisplay.lyricsOffset
}
