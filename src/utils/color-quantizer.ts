export interface RGB {
  r: number
  g: number
  b: number
}

// ---- Median-Cut 颜色量化 ----

/** 从 15-bit 量化值提取 R/G/B 分量 (各5位) */
function quantizedRed(c: number): number {
  return (c >> 10) & 31
}
function quantizedGreen(c: number): number {
  return (c >> 5) & 31
}
function quantizedBlue(c: number): number {
  return c & 31
}

interface Swatch extends RGB {
  population: number
}

function createSwatch(red: number, green: number, blue: number, population: number): Swatch {
  return { r: red << 3, g: green << 3, b: blue << 3, population }
}

class VBox {
  histogram: Uint32Array
  colors: Int16Array
  lowerIndex: number
  upperIndex: number
  minRed = 0
  maxRed = 0
  minGreen = 0
  maxGreen = 0
  minBlue = 0
  maxBlue = 0
  population = 0

  constructor(histogram: Uint32Array, colors: Int16Array, lower: number, upper: number) {
    this.histogram = histogram
    this.colors = colors
    this.lowerIndex = lower
    this.upperIndex = upper
    this.fitBox()
  }

  getVolume(): number {
    return (
      (this.maxRed - this.minRed + 1)
      * (this.maxGreen - this.minGreen + 1)
      * (this.maxBlue - this.minBlue + 1)
    )
  }

  canSplit(): boolean {
    return this.upperIndex > this.lowerIndex
  }

  fitBox(): void {
    this.minRed = this.minGreen = this.minBlue = Number.MAX_VALUE
    this.maxRed = this.maxGreen = this.maxBlue = 0
    this.population = 0

    for (let i = this.lowerIndex; i <= this.upperIndex; i++) {
      const c = this.colors[i]
      this.population += this.histogram[c]
      const r = quantizedRed(c)
      const g = quantizedGreen(c)
      const b = quantizedBlue(c)
      if (r > this.maxRed)
        this.maxRed = r
      if (r < this.minRed)
        this.minRed = r
      if (g > this.maxGreen)
        this.maxGreen = g
      if (g < this.minGreen)
        this.minGreen = g
      if (b > this.maxBlue)
        this.maxBlue = b
      if (b < this.minBlue)
        this.minBlue = b
    }
  }

  splitBox(): VBox {
    if (!this.canSplit())
      throw new Error('Cannot split a box with only 1 color')
    const splitPoint = this.findSplitPoint()
    const newBox = new VBox(this.histogram, this.colors, splitPoint + 1, this.upperIndex)
    this.upperIndex = splitPoint
    this.fitBox()
    return newBox
  }

  private getLongestColorDimension(): number {
    const rLen = this.maxRed - this.minRed
    const gLen = this.maxGreen - this.minGreen
    const bLen = this.maxBlue - this.minBlue
    if (rLen >= gLen && rLen >= bLen)
      return -3 // Red
    if (gLen >= rLen && gLen >= bLen)
      return -2 // Green
    return -1 // Blue
  }

  private findSplitPoint(): number {
    const dimension = this.getLongestColorDimension()
    VBox.modifySignificantOctet(this.colors, dimension, this.lowerIndex, this.upperIndex)
    this.colors.subarray(this.lowerIndex, this.upperIndex + 1).sort()
    VBox.modifySignificantOctet(this.colors, dimension, this.lowerIndex, this.upperIndex)

    const midPopulation = this.population / 2
    let count = 0
    for (let i = this.lowerIndex; i <= this.upperIndex; i++) {
      count += this.histogram[this.colors[i]]
      if (count >= midPopulation) {
        return Math.min(this.upperIndex - 1, i)
      }
    }
    return this.lowerIndex
  }

  static modifySignificantOctet(colors: Int16Array, dim: number, lower: number, upper: number): void {
    switch (dim) {
      case -3: // Red is already MSB
        break
      case -2: // Swap Green to MSB
        for (let i = lower; i <= upper; i++) {
          const c = colors[i]
          colors[i] = (quantizedGreen(c) << 10) | (quantizedRed(c) << 5) | quantizedBlue(c)
        }
        break
      case -1: // Swap Blue to MSB
        for (let i = lower; i <= upper; i++) {
          const c = colors[i]
          colors[i] = (quantizedBlue(c) << 10) | (quantizedGreen(c) << 5) | quantizedRed(c)
        }
        break
    }
  }

  getAverageColor(): Swatch {
    let totalR = 0
    let totalG = 0
    let totalB = 0
    let totalPop = 0
    for (let i = this.lowerIndex; i <= this.upperIndex; i++) {
      const c = this.colors[i]
      const count = this.histogram[c]
      totalPop += count
      totalR += count * quantizedRed(c)
      totalG += count * quantizedGreen(c)
      totalB += count * quantizedBlue(c)
    }
    return createSwatch(
      Math.round(totalR / totalPop),
      Math.round(totalG / totalPop),
      Math.round(totalB / totalPop),
      totalPop,
    )
  }
}

/** 最小堆优先队列 */
class PriorityQueue<T> {
  private readonly data: T[]
  private readonly compare: (a: T, b: T) => number

  constructor(data: T[], compare: (a: T, b: T) => number) {
    this.data = data
    this.compare = compare
    if (this.length > 0) {
      for (let i = (this.length >> 1) - 1; i >= 0; i--) this._down(i)
    }
  }

  get length() {
    return this.data.length
  }

  push(item: T): void {
    this.data.push(item)
    this._up(this.length - 1)
  }

  pop(): T | undefined {
    if (this.length === 0)
      return undefined
    const top = this.data[0]
    const bottom = this.data.pop()!
    if (this.length > 0) {
      this.data[0] = bottom
      this._down(0)
    }
    return top
  }

  private _up(pos: number): void {
    const { data, compare } = this
    const item = data[pos]
    while (pos > 0) {
      const parent = (pos - 1) >> 1
      const parentItem = data[parent]
      if (compare(item, parentItem) >= 0)
        break
      data[pos] = parentItem
      pos = parent
    }
    data[pos] = item
  }

  private _down(pos: number): void {
    const { data, compare } = this
    const half = this.length >> 1
    const item = data[pos]
    while (pos < half) {
      let left = 1 + (pos << 1)
      let best = data[left]
      const right = left + 1
      if (right < this.length && compare(data[right], best) < 0) {
        left = right
        best = data[right]
      }
      if (compare(best, item) >= 0)
        break
      data[pos] = best
      pos = left
    }
    data[pos] = item
  }
}

/** HSL 颜色过滤器 */
const BLACK_MAX_LIGHTNESS = 0.1
const WHITE_MIN_LIGHTNESS = 0.85
const WHITE_MAX_SATURATION = 0.1

// 近黑、近白过滤只需亮度和饱和度。这里保留浮点精度，不做展示用的百分比取整。
function isColorAllowed(r: number, g: number, b: number) {
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  const lightness = (max + min) / 2
  if (lightness <= BLACK_MAX_LIGHTNESS)
    return false
  if (lightness < WHITE_MIN_LIGHTNESS)
    return true
  const saturation = max === min ? 0 : (max - min) / (1 - Math.abs(2 * lightness - 1))
  return saturation > WHITE_MAX_SATURATION
}

function quantize(pixels: Uint8ClampedArray, maxColors: number): Swatch[] {
  const histogram = new Uint32Array(32768)

  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0)
      continue
    const idx = ((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3)
    histogram[idx]++
  }

  const colors: number[] = []
  for (let i = 0; i < histogram.length; i++) {
    if (histogram[i] && isColorAllowed(quantizedRed(i) << 3, quantizedGreen(i) << 3, quantizedBlue(i) << 3))
      colors.push(i)
  }

  // 纯黑白封面没有通过过滤的颜色，保留原始色域。
  if (!colors.length) {
    for (let i = 0; i < histogram.length; i++) {
      if (histogram[i])
        colors.push(i)
    }
  }
  if (colors.length <= maxColors)
    return colors.map(c => createSwatch(quantizedRed(c), quantizedGreen(c), quantizedBlue(c), histogram[c]))

  const initialBox = new VBox(histogram, Int16Array.from(colors), 0, colors.length - 1)
  const queue = new PriorityQueue([initialBox], (a, b) => b.getVolume() - a.getVolume())

  while (queue.length < maxColors) {
    const box = queue.pop()
    if (!box || !box.canSplit())
      break
    queue.push(box.splitBox())
    queue.push(box)
  }

  const result: Swatch[] = []
  while (queue.length) {
    const swatch = queue.pop()!.getAverageColor()
    if (isColorAllowed(swatch.r, swatch.g, swatch.b))
      result.push(swatch)
  }
  return result.length ? result : [initialBox.getAverageColor()]
}

export function dominantColor(image: ImageData): RGB | null {
  let dominant: Swatch | null = null
  for (const swatch of quantize(image.data, 16)) {
    if (!dominant || swatch.population > dominant.population)
      dominant = swatch
  }
  return dominant
}
