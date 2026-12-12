import { t } from '@/i18n'

const videoSourceMap: Record<string, string> = {
  get web() {
    return t('SongVideoEditDialog.official_website')
  },
  get mys() {
    return t('SongVideoEditDialog.hoyolab_china')
  },
  bilibili: 'Bilibili',
}

export function videoSourceName(source: string) {
  return videoSourceMap[source] || source
}
