import type { RGB } from './color-quantizer'
import { dominantColor } from './color-quantizer'

interface HSL {
  h: number
  s: number
  l: number
}

// ---- 颜色转换 ----

/** RGB(0-255) → HSL (h:0-360, s:0-100, l:0-100) */
function rgbToHsl({ r, g, b }: RGB): HSL {
  r /= 255
  g /= 255
  b /= 255
  const min = Math.min(r, g, b)
  const max = Math.max(r, g, b)
  const delta = max - min
  let h = 0
  let s = 0
  let l = (max + min) / 2

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1))
    if (max === r)
      h = ((g - b) / delta) % 6
    else if (max === g)
      h = (b - r) / delta + 2
    else h = (r - g) / delta + 4
  }

  h = Math.round(60 * h) % 360
  if (h < 0)
    h += 360
  s = Math.round(+(s * 100).toFixed(1))
  l = Math.round(+(l * 100).toFixed(1))

  return { h, s, l }
}

/** HSL (h:0-360, s:0-100, l:0-100) → RGB(0-255) */
function hslToRgb({ h, s, l }: HSL): RGB {
  l /= 100
  const f = (n: number) => (n + h / 30) % 12
  const a = (s / 100) * Math.min(l, 1 - l)
  const calc = (n: number) =>
    l - a * Math.max(-1, Math.min(f(n) - 3, Math.min(9 - f(n), 1)))
  return {
    r: 255 * calc(0),
    g: 255 * calc(8),
    b: 255 * calc(4),
  }
}

// ---- 渐变色计算核心算法 ----

/**
 * 根据 dominantColor 计算背景渐变的顶部色和底部色
 * 返回 [topColorString, bottomColorString]
 */
function computeGradientColors({ h, s, l }: HSL): [string, string] {
  let adjustedS = s
  let topL = l
  let bottomL = l

  if (l < 20) {
    // 暗色区间
    topL = 0.21 * l + 18
    if (topL > 20)
      topL -= 1
    bottomL = 0.11 * l + 8

    if (l === 0) {
      adjustedS = 0
    }
    else if (l < 5) {
      adjustedS = s / ((Math.abs(100 - l) / l) * 0.5)
    }
    else if (l < 15) {
      adjustedS
        = s / ((Math.abs(l - 50) * Math.abs(l - 50)) / 800 - 0.01 * l)
    }
    else {
      adjustedS = s / ((Math.abs(l - 50) * Math.abs(l - 50)) / 800)
    }
  }
  else if (l < 71) {
    // 中间色区间
    topL = 0.1 * l + 30
    if (topL > 35)
      topL -= 1
    bottomL = 0.1 * l + 10
    // 饱和度不变
  }
  else {
    // 亮色区间
    topL = 0.21 * l + 20
    bottomL = 0.11 * l + 10

    if (l < 96) {
      adjustedS = s / ((Math.abs(l - 50) * Math.abs(l - 50)) / 400)
    }
    else if (l < 100) {
      adjustedS = s / ((l / (100 - l)) * 0.5)
    }
    else {
      adjustedS = 0
    }
  }

  const topColor = hslToRgb({
    h,
    s: Math.round(adjustedS),
    l: Math.round(topL),
  })
  const bottomColor = hslToRgb({
    h,
    s: Math.round(adjustedS),
    l: Math.round(bottomL),
  })

  return [
    `rgb(${topColor.r}, ${topColor.g}, ${topColor.b})`,
    `rgb(${bottomColor.r}, ${bottomColor.g}, ${bottomColor.b})`,
  ]
}

export const fallbackCoverColors = {
  gradient: 'linear-gradient(to bottom, #111827, #111827)',
  accent: '#ffffff',
}

/** 共享一次取色结果，生成播放器背景和频谱强调色。 */
export function getImageColors(image: ImageData): typeof fallbackCoverColors {
  const color = dominantColor(image)
  if (!color)
    return { ...fallbackCoverColors }
  const hsl = rgbToHsl(color)
  const [top, bottom] = computeGradientColors(hsl)
  const { h, s, l } = hsl
  return {
    gradient: `linear-gradient(to bottom, ${top} 0%, ${bottom} 100%)`,
    accent: `hsl(${h}, ${s}%, ${Math.max(65, l)}%)`,
  }
}
