import type { AppConfigResponse, MediaSourceConfig, QualityConfig } from '@/types/core'
import type { MediaSourceSelection } from '@/types/player'
import { defineStore } from 'pinia'
import { pingMediaSource } from '@/api/media'
import { i18n } from '@/i18n'

// 每个源的延迟测试轮数
const LATENCY_TEST_ROUNDS = 3
// 每个源完成全部测试轮数的总时限（毫秒），超时视为测试失败
const LATENCY_TEST_TIMEOUT = 3000

export const useMediaSourceStore = defineStore('media-source', () => {
  // 媒体源配置列表
  const sources = ref<MediaSourceConfig[]>([])
  const qualities = ref<QualityConfig[]>([])
  const defaultQualityLevel = ref<number | null>(null)
  const regions = ref<AppConfigResponse['regions']>([])
  const playableById = computed(() => {
    const supported = new Set(sources.value.flatMap(s => s.supportedQualities))
    const audio = document.createElement('audio')
    return new Map(qualities.value.filter(q => supported.has(q.id) && audio.canPlayType(q.mimeType)).map(q => [q.id, q.level] as const))
  })
  const canPlay = computed(() => defaultQualityLevel.value !== null && playableById.value.size > 0)
  const qualityOptions = computed(() => qualities.value.map(q => ({ id: q.id, value: q.level, label: q.names[i18n.global.locale.value], description: q.description })))
  const playerQualityOptions = computed(() => [...qualityOptions.value].reverse())
  function qualityName(level: number | null) {
    return qualityOptions.value.find(q => q.value === level)?.label ?? '—'
  }
  function regionName(value: string) {
    return regions.value.find(r => r.value === value)?.names[i18n.global.locale.value] ?? value
  }
  // 用户选择的媒体源，'auto' 表示自动选择
  const selectedSource = ref<MediaSourceSelection>('auto')
  // 自动模式下优先使用的节点（延迟最低）
  const autoPreferredNode = ref<string | null>(null)
  // 各源平均延迟（毫秒）
  const latencyResults = ref<Record<string, number>>({})
  // 是否正在测试延迟
  const isTestingLatency = ref(false)
  // 配置是否已加载完成
  const isLoaded = ref(false)

  // 实际生效的优先节点：自动模式下取延迟最低节点，否则取用户手动选择的源
  const effectiveSource = computed<string | null>(() => {
    if (selectedSource.value === 'auto')
      return autoPreferredNode.value
    return selectedSource.value
  })

  // 测试所有源的延迟，多轮取平均，将延迟最低的源设为自动优先节点
  async function testLatency() {
    if (sources.value.length === 0)
      return
    isTestingLatency.value = true
    try {
      const results = await Promise.all(sources.value.map(async (source) => {
        // 3 秒内未完成全部测试轮数视为该源测试失败
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), LATENCY_TEST_TIMEOUT)
        try {
          let total = 0
          let count = 0
          for (let i = 0; i < LATENCY_TEST_ROUNDS; i++) {
            if (controller.signal.aborted)
              return { name: source.name, latency: null }
            const latency = await pingMediaSource(source.baseUrl, controller.signal)
            if (latency !== null) {
              total += latency
              count++
            }
          }
          return { name: source.name, latency: count > 0 ? total / count : null }
        }
        finally {
          clearTimeout(timer)
        }
      }))

      const nextResults: Record<string, number> = {}
      let bestName: string | null = null
      let bestLatency = Infinity
      for (const { name, latency } of results) {
        if (latency !== null) {
          nextResults[name] = latency
          if (latency < bestLatency) {
            bestLatency = latency
            bestName = name
          }
        }
      }
      latencyResults.value = nextResults
      autoPreferredNode.value = bestName
    }
    finally {
      isTestingLatency.value = false
    }
  }

  function configure(data: AppConfigResponse) {
    const list = Array.isArray(data.qualities) ? data.qualities : []
    const valid = list.every(q =>
      Number.isInteger(q?.id) && q.id > 0
      && Number.isInteger(q.level) && q.level > 0
      && [q.names?.['zh-CN'], q.names?.['zh-TW'], q.names?.en, q.description].every(v => typeof v === 'string' && v.trim())
      && typeof q.mimeType === 'string' && /^audio\//i.test(q.mimeType),
    )
    && new Set(list.map(q => q.id)).size === list.length
    && new Set(list.map(q => q.level)).size === list.length
    && list.some(q => q.level === data.defaultQualityLevel)
    qualities.value = valid ? [...list].sort((a, b) => a.level - b.level) : []
    defaultQualityLevel.value = valid ? data.defaultQualityLevel : null
    regions.value = Array.isArray(data.regions) ? data.regions.filter(r => r?.value && r.names) : []
    sources.value = Array.isArray(data.sources) ? data.sources.filter(s => s?.name && s.baseUrl && Array.isArray(s.supportedQualities)) : []
    isLoaded.value = true
    if (canPlay.value) {
      if (!sources.value.some(s => s.name === selectedSource.value))
        selectedSource.value = 'auto'
      if (!sources.value.some(s => s.name === autoPreferredNode.value))
        autoPreferredNode.value = null
      void testLatency()
    }
  }

  // 选择媒体源（'auto' 或具体源名称）
  function selectSource(source: MediaSourceSelection) {
    selectedSource.value = source
  }

  return {
    sources,
    selectedSource,
    autoPreferredNode,
    latencyResults,
    isTestingLatency,
    isLoaded,
    effectiveSource,
    configure,
    qualities,
    qualityOptions,
    qualityName,
    regions,
    regionName,
    defaultQualityLevel,
    playableById,
    playerQualityOptions,
    canPlay,
    testLatency,
    selectSource,
  }
}, {
  persist: {
    pick: ['selectedSource', 'autoPreferredNode'],
  },
})
