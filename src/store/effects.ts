import type { AudioEffectsSettings, Equalizer } from '@/utils/audio-effects'
import type { Room } from '@/utils/reverb'
import { t } from '@/i18n'
import { bands } from '@/utils/audio-effects'
import { rooms } from '@/utils/reverb'

const presets = {
  flat: bands.map(() => 0),
  orchestra: [2, 3, 1, 0, -1, -1, 0, 2, 2, 1],
  battle: [4, 4, 2, -1, -2, 0, 1, 3, 2, 1],
  folk: [0, 0, 1, 0, 0, 1, 2, 1, 2, 1],
  piano: [0, 1, 1, 0, -1, 0, 2, 2, 1, 1],
  electronic: [4, 3, 1, -1, -2, -1, 1, 2, 3, 2],
  ambient: [2, 2, 1, 1, 0, -1, -2, -2, 0, 1],
  vocal: [-2, -2, -1, -1, 0, 2, 3, 2, 1, 0],
  warm: [1, 2, 2, 1, 0, 0, -1, -2, -2, -1],
  clear: [0, 0, -1, -2, -1, 0, 1, 2, 2, 1],
  low: [4, 4, 3, 1, 0, 0, 0, 0, 0, 0],
  high: [0, 0, 0, 0, 0, 0, 1, 2, 3, 3],
  soft: [0, 1, 1, 0, 0, -1, -2, -3, -2, -1],
}

function copyEq({ gains, auto, preamp }: Equalizer): Equalizer {
  return { gains: [...gains], auto, preamp }
}

export const useEffectsStore = defineStore('audio-effects', () => {
  const enabled = ref(false)
  const eq = ref(true)
  const selected = ref('flat')
  const draft = ref<Equalizer>({ gains: [...presets.flat], auto: true, preamp: 0 })
  const saved = ref<(Equalizer & { name: string, id: string })[]>([])
  const bass = ref(30)
  const width = ref(115)
  const balance = ref(0)
  const bassOn = ref(false)
  const widthOn = ref(false)
  const balanceOn = ref(false)
  const reverbOn = ref(false)
  const room = ref<Room>('hall')
  const mix = ref(15)
  const builtins = computed(() => (Object.keys(presets) as (keyof typeof presets)[]).map(id => ({
    id,
    name: t(`Effects.${id}`),
    gains: presets[id],
    auto: true,
    preamp: 0,
  })))
  const current = computed(() => [...builtins.value, ...saved.value].find(p => p.id === selected.value))
  const name = computed(() => current.value?.name ?? t('Effects.custom'))
  const settings = computed<AudioEffectsSettings>(() => ({
    ...copyEq(current.value ?? draft.value),
    enabled: enabled.value,
    eq: eq.value,
    bass: bassOn.value ? bass.value : 0,
    width: widthOn.value ? width.value : 100,
    balance: balanceOn.value ? balance.value : 0,
    reverb: reverbOn.value && Object.hasOwn(rooms, room.value) && mix.value > 0
      ? { room: room.value, mix: Math.min(1, mix.value / 100) }
      : undefined,
  }))

  function edit() {
    if (current.value) {
      draft.value = copyEq(current.value)
      selected.value = 'custom'
    }
    return draft.value
  }

  function save(label: string, id?: string) {
    const presetId = id ?? String(Date.now())
    const target = saved.value.find(p => p.id === presetId)
    if (target) {
      Object.assign(target, copyEq(settings.value), { name: label })
    }
    else {
      saved.value.push({ ...copyEq(settings.value), id: presetId, name: label })
    }
    selected.value = presetId
  }

  return {
    enabled,
    eq,
    draft,
    selected,
    saved,
    bass,
    width,
    balance,
    bassOn,
    widthOn,
    balanceOn,
    reverbOn,
    room,
    mix,
    builtins,
    name,
    settings,
    edit,
    save,
  }
}, {
  persist: { pick: ['enabled', 'eq', 'draft', 'selected', 'saved', 'bass', 'width', 'balance', 'bassOn', 'widthOn', 'balanceOn', 'reverbOn', 'room', 'mix'] },
})
