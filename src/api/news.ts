import type { VideoSource } from '@/types/tag'
import { newsApiBase } from '@/constants'
import { fetchJson } from '@/utils/fetch'

const officialProducts: Record<string, string> = {
  'ys.mihoyo.com': 'genshin',
  'sr.mihoyo.com': 'starrail',
  'zzz.mihoyo.com': 'zzz',
  'bh3.mihoyo.com': 'honkai3',
  'wd.mihoyo.com': 'wd',
  'planet.mihoyo.com': 'planet',
}

interface NewsVideoResponse {
  code: number
  data: {
    video?: { type: string, url: string } | null
    videoUrl?: string
  } | null
}

export async function getVideoUrlApi({ source, link, id }: VideoSource) {
  let path: string
  if (source === 'mys') {
    path = `video/miyoushe/${encodeURIComponent(id)}`
  }
  else {
    const product = officialProducts[new URL(link).hostname]
    if (source !== 'web' || !product)
      throw new Error('Unsupported video source')
    path = `detail/${product}.web_cn-${encodeURIComponent(id)}`
  }

  // HoyoNews 即使业务失败也返回 HTTP 200。
  const { code, data } = await fetchJson<NewsVideoResponse>(`${newsApiBase}/news/${path}`, false)
  const url = source === 'mys' ? data?.videoUrl : data?.video?.type === 'link' && data.video.url
  if (code !== 200 || !url || new URL(url).protocol !== 'https:')
    throw new Error('Video unavailable')
  return url
}
