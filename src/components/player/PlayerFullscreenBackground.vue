<script setup lang="ts">
import { usePlayerCoverColors } from '@/composables/usePlayerCoverColors'
import { usePlayerStore } from '@/store/player'
import { fallbackCoverColors } from '@/utils/cover'

const props = defineProps<{ canvas: HTMLCanvasElement | null }>()
const { isFullscreen, fullscreenBackgroundStyle } = storeToRefs(usePlayerStore())

const { coverUrl: backgroundCoverUrl, gradient: coverGradient } = usePlayerCoverColors()
const blurredCoverUrl = ref('')
const blurredCoverAngle = ref('0deg')
watch([isFullscreen, fullscreenBackgroundStyle, backgroundCoverUrl], async ([fullscreen, style, url], _, onCleanup) => {
  blurredCoverUrl.value = ''
  if (!fullscreen || style !== 'blurred-cover' || !url)
    return

  let cancelled = false
  onCleanup(() => {
    cancelled = true
  })
  const image = new Image()
  image.src = url
  try {
    await image.decode()
    if (!cancelled && url === backgroundCoverUrl.value) {
      blurredCoverAngle.value = `${Math.random() * 48 - 24}deg`
      blurredCoverUrl.value = url
    }
  }
  catch {
    // 封面加载失败时继续使用底层渐变。
  }
}, { immediate: true })

const showBlurredCoverFlow = computed(() => fullscreenBackgroundStyle.value === 'blurred-cover'
  && !!blurredCoverUrl.value && blurredCoverUrl.value === backgroundCoverUrl.value)
const isLocalDev = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
const blurredCoverImage = ref<HTMLImageElement | null>(null)

watchPostEffect((onCleanup) => {
  if (!isLocalDev)
    return

  const image = blurredCoverImage.value
  const canvas = props.canvas
  const rotor = image?.parentElement
  const background = rotor?.parentElement
  const ctx = canvas?.getContext('2d')
  if (!image || !canvas || !rotor || !background || !ctx)
    return

  const drawViewport = () => {
    const style = getComputedStyle(image)
    const width = Number.parseFloat(style.width)
    const height = Number.parseFloat(style.height)
    const rotation = new DOMMatrixReadOnly(getComputedStyle(rotor).transform)
    const drift = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform)
    const inverse = rotation.multiply(drift).inverse()
    const bounds = background.getBoundingClientRect()
    const left = Math.max(bounds.left, 0)
    const right = Math.min(bounds.right, window.innerWidth)
    const top = Math.max(bounds.top, 0)
    const bottom = Math.min(bounds.bottom, window.innerHeight)

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!width || !height || right <= left || bottom <= top)
      return

    // 将视口四角逆变换到背景图坐标，保留旋转后的真实取景形状。
    const originX = bounds.left + (bounds.width + width) / 2
    const originY = bounds.top + (bounds.height + height) / 2
    ctx.beginPath()
    for (const [x, y] of [[left, top], [right, top], [right, bottom], [left, bottom]]) {
      const point = inverse.transformPoint(new DOMPoint(x - originX, y - originY))
      ctx.lineTo((0.5 + point.x / width) * canvas.width, (0.5 + point.y / height) * canvas.height)
    }
    ctx.closePath()
    ctx.lineWidth = 5
    ctx.strokeStyle = '#111827'
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#facc15'
    ctx.stroke()
  }

  let frame = 0
  function update() {
    drawViewport()
    frame = requestAnimationFrame(update)
  }
  update()
  onCleanup(() => cancelAnimationFrame(frame))
})

const bg1 = ref(fallbackCoverColors.gradient)
const bg2 = ref(fallbackCoverColors.gradient)
const showBackground = ref(1)

watch(coverGradient, (gradient) => {
  if (showBackground.value !== 1) {
    bg1.value = gradient
    showBackground.value = 1
  }
  else {
    bg2.value = gradient
    showBackground.value = 2
  }
}, { immediate: true })

defineExpose({ showBlurredCoverFlow })
</script>

<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden bg-gray-900" aria-hidden="true">
    <div
      class="background-gradient absolute inset-0 transition-opacity duration-700"
      :style="{ background: bg1 }"
      :class="showBackground === 1 ? 'opacity-100' : 'opacity-0'"
    />
    <div
      class="background-gradient absolute inset-0 transition-opacity duration-700"
      :style="{ background: bg2 }"
      :class="showBackground === 2 ? 'opacity-100' : 'opacity-0'"
    />
    <Transition v-if="isFullscreen" name="background-flow">
      <div v-if="showBlurredCoverFlow" :key="blurredCoverUrl" class="absolute inset-0">
        <div class="background-cover-rotor" :style="{ '--cover-start-angle': blurredCoverAngle }">
          <img ref="blurredCoverImage" :src="blurredCoverUrl" class="background-flow-cover" alt="">
        </div>
      </div>
    </Transition>
  </div>
  <div class="background-mask absolute inset-0" />
</template>

<style scoped>
.background-mask {
  background: rgba(0, 0, 0, 0.25);
}

.background-flow-enter-active,
.background-flow-leave-active {
  transition: opacity 700ms ease;
}

.background-flow-enter-from,
.background-flow-leave-to {
  opacity: 0;
}

.background-cover-rotor {
  --cover-size: calc(180vmax + 140vmin);
  --cover-cycle: 60s;
  position: absolute;
  /* 取景中心偏向封面任一区域时，仍给旋转和模糊留出边缘。 */
  top: 50%;
  left: 50%;
  width: var(--cover-size);
  height: var(--cover-size);
  transform: translate(-50%, -50%) rotate(var(--cover-start-angle));
  animation: background-cover-spin var(--cover-cycle) linear infinite;
}

.background-flow-cover {
  display: block;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: cover;
  filter: blur(clamp(64px, 12vmax, 240px)) brightness(0.8);
  opacity: 0.85;
  animation: background-cover-drift var(--cover-cycle) ease-in-out infinite;
}

@keyframes background-cover-spin {
  from { transform: translate(-50%, -50%) rotate(var(--cover-start-angle)); }
  to { transform: translate(-50%, -50%) rotate(calc(var(--cover-start-angle) + 360deg)); }
}

@keyframes background-cover-drift {
  0%, 100% { transform: translate(20%, 18%); }
  25% { transform: translate(-20%, 18%); }
  50% { transform: translate(-20%, -18%); }
  75% { transform: translate(20%, -18%); }
}

@media (prefers-reduced-motion: reduce) {
  .background-cover-rotor,
  .background-flow-cover {
    animation: none;
  }

  .background-gradient,
  .background-flow-enter-active,
  .background-flow-leave-active {
    transition: none;
  }
}
</style>
