import type { PlatformInfoMap } from '@/types/core'
import { resourceBase } from '@/constants'
import { useMainStore } from '@/store/main'

export function getCoverUrl(platforms: PlatformInfoMap, size: '96px' | '128px' | '256px' | '512px' | '800px', coverUrl?: string | null) {
  if (coverUrl)
    return coverUrl
  if (platforms.ncm) {
    return `${resourceBase}/cover/ncm/${platforms.ncm.id}_${size}.jpg`
  }
  if (platforms.qq) {
    return `${resourceBase}/cover/qq/${platforms.qq.id}_${size}.jpg`
  }
  return ''
}

export function getProductName(product: string = '') {
  return useMainStore().productNameMap[product] || product
}

export function getProductCode(productName: string): string {
  return useMainStore().productAliasMap[productName] ?? ''
}

export function getProductIconUrl(productName: string, size?: string) {
  const code = getProductCode(productName) || productName
  if (size) {
    return `/images/icon/${code}-${size}.png`
  }
  return `/images/icon/${code}.png`
}
