import type { NeteaseClientSchemeParams } from '@/types/netease'
import { iOSUserAgentRegex, mobileUserAgentRegex } from '@/constants'

function isMobile() {
  const ua = navigator.userAgent
  return mobileUserAgentRegex.test(ua)
}

export function isIOS() {
  const ua = navigator.userAgent
  return iOSUserAgentRegex.test(ua)
    || (
      navigator.platform === 'MacIntel'
      && navigator.maxTouchPoints > 1
    )
}

export function goNeteaseClient(params: NeteaseClientSchemeParams) {
  if (isMobile()) {
    // 唤起网易云音乐 App
    window.location.href = `orpheus://${params.type}/${params.id}`
  }
  else {
    // 唤起网易云音乐 PC 客户端
    const data = window.btoa(JSON.stringify(params))
    window.open(`orpheus://${data}`, '_blank')
  }
}
