import type { AudioQuality, FullscreenBackgroundStyle, FullscreenCoverShape } from '@/types/player'
import { t } from '@/i18n'

export const apiBase = import.meta.env.VITE_API_BASE as string
export const newsApiBase = 'https://news-api.amarea.cn'
export const resourceBase = import.meta.env.VITE_RESOURCE_BASE as string
export const userApiBase = import.meta.env.VITE_USER_API_BASE as string

export const siteUrl = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, '') ?? ''

export const fullscreenCoverOptions: { value: FullscreenCoverShape, label: string }[] = [
  { value: 'square', get label() {
    return t('Settings.square')
  } },
  { value: 'circle', get label() {
    return t('Settings.circle')
  } },
  { value: 'vinyl', get label() {
    return t('Settings.vinyl')
  } },
]

export const fullscreenBackgroundOptions: { value: FullscreenBackgroundStyle, label: string }[] = [
  { value: 'default', get label() {
    return t('Settings.fullscreen_background_default')
  } },
  { value: 'blurred-cover', get label() {
    return t('Settings.fullscreen_background_dynamic_glow')
  } },
]

export const audioQualityOptions: { value: AudioQuality, label: string, key: string, desc: string }[] = [
  { value: 9, get label() {
    return t('index.lossless')
  }, key: 'flac', get desc() {
    return t('index.flac_lossless_audio')
  } },
  { value: 5, get label() {
    return t('index.high')
  }, key: 'mp3_320', desc: 'MP3 320kbps' },
  { value: 1, get label() {
    return t('index.standard')
  }, key: 'mp3_128', desc: 'MP3 128kbps' },
]

export function getQualityLabel(q: AudioQuality): string {
  return audioQualityOptions.find(o => o.value === q)?.label ?? t('index.high_quality')
}

export function getQualityKey(q: AudioQuality): string {
  return audioQualityOptions.find(o => o.value === q)?.key ?? 'mp3_320'
}

// 音质数值 → 中文名（媒体源 supportedQualities 展示用，未知值回退）
export function getQualityName(q: number): string {
  return audioQualityOptions.find(o => o.value === q)?.label ?? t('index.quality', { p0: q })
}

// 媒体源区域标签配置（名称与徽标样式）
export interface MediaSourceRegionOption {
  value: string
  label: string
  badgeClass: string
}

export const mediaSourceRegionOptions: MediaSourceRegionOption[] = [
  { value: 'china', get label() {
    return t('index.mainland_china')
  }, badgeClass: 'bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400' },
  { value: 'overseas', get label() {
    return t('index.overseas')
  }, badgeClass: 'bg-purple-100 dark:bg-purple-500/15 text-purple-700 dark:text-purple-400' },
  { value: 'global', get label() {
    return t('index.global')
  }, badgeClass: 'bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400' },
]

export const artistPriorityGroups = [
  { label: '作曲', roles: ['作曲'] },
  { label: '编曲', roles: ['编曲'] },
  { label: '作词', roles: ['作词'] },
  { label: '演唱 / 人声', roles: ['歌手', '演唱', '人声', '主唱'] },
  { label: '制作人', roles: ['制作人'] },
]

export const artistTypeSort = [
  '作曲',
  '编曲',
  '作词',
  '歌手',
  '演唱',
  '人声',
]

export const lyricTimeRegex = /\[\d{2}:\d{2}\.\d{2,3}(?:\.\d{3})?\]/
export const lyricsFontSizeRange = { min: 12, max: 48 }
export const lyricsFontWeightRange = { min: 300, max: 700, step: 100 }
export const defaultLyricsDisplay = {
  lyricsOffset: 0,
  lyricsFontSize: 16,
  lyricsFontWeight: 400,
  lyricsPerspective: false,
}

export const mobileUserAgentRegex = /iPhone|phone|android|iPod|pad|iPad/i

export const iOSUserAgentRegex = /iPhone|iPad|iPod/i

export const appTitle = 'HOYO-MiX Online'
export const appVersion = __APP_VERSION__
export const getAppDescription = () => t('index.hoyomix_online_is_a_soundtrack_database_for_hoyoverse_games')
export const appGithubRepoUrl = 'https://github.com/orilights/hoyomix-web'
