<script setup lang="ts">
import { t } from '@/i18n'
import { useEffectsStore } from '@/store/effects'

const effects = useEffectsStore()
const action = ref<'save' | 'rename' | 'delete' | 'overwrite'>('save')
const open = ref(false)
const label = ref('')
const target = ref('')
const saved = computed(() => effects.saved.find(item => item.id === effects.selected))
const duplicate = computed(() => [...effects.builtins, ...effects.saved].some(p =>
  p.name === label.value.trim() && !(action.value === 'rename' && p.id === target.value)) || label.value.trim() === t('Effects.custom'))

function start(mode: typeof action.value) {
  action.value = mode
  target.value = saved.value?.id ?? effects.saved[0]?.id ?? ''
  label.value = mode === 'rename' ? effects.name : ''
  open.value = true
}

function confirm() {
  const item = effects.saved.find(p => p.id === target.value)
  if (action.value === 'delete' && item) {
    effects.edit()
    effects.saved.splice(effects.saved.indexOf(item), 1)
  }
  else if (action.value === 'overwrite' && item) {
    effects.save(item.name, item.id)
  }
  else if (label.value.trim() && !duplicate.value) {
    if (action.value === 'rename' && item)
      item.name = label.value.trim()
    else
      effects.save(label.value.trim())
  }
  open.value = false
}
</script>

<template>
  <div class="flex min-w-0 flex-1 items-center gap-1">
    <select v-model="effects.selected" :aria-label="t('Effects.preset')" class="control min-w-0 flex-1">
      <option v-for="p in effects.builtins" :key="p.id" :value="p.id">
        {{ p.name }}
      </option>
      <option value="custom">
        {{ t('Effects.custom') }}
      </option>
      <optgroup v-if="effects.saved.length" :label="t('Effects.saved')">
        <option v-for="p in effects.saved" :key="p.id" :value="p.id">
          {{ p.name }}
        </option>
      </optgroup>
    </select>
    <button class="tool" :aria-label="t('Effects.save')" :title="t('Effects.save')" @click="start('save')">
      <LucidePlus class="size-4.5" />
    </button>
    <button v-if="effects.saved.length && !saved" class="tool" :aria-label="t('Effects.overwrite')" :title="t('Effects.overwrite')" @click="start('overwrite')">
      <LucideSave class="size-4" />
    </button>
    <template v-if="saved">
      <button class="tool" :aria-label="t('Effects.rename')" :title="t('Effects.rename')" @click="start('rename')">
        <LucidePencil class="size-4" />
      </button>
      <button class="tool" :aria-label="t('Effects.delete')" :title="t('Effects.delete')" @click="start('delete')">
        <LucideTrash2 class="size-4" />
      </button>
    </template>
    <button class="tool" :aria-label="t('Effects.reset')" :title="t('Effects.reset')" @click="effects.selected = 'flat'">
      <LucideRotateCcw class="size-4" />
    </button>
  </div>
  <AppDialog v-model="open" :title="t(`Effects.${action}`)">
    <form class="p-5 text-sm text-gray-900 dark:text-gray-100" @submit.prevent="confirm">
      <p v-if="action === 'delete'" class="break-words">
        {{ effects.name }}
      </p>
      <select v-else-if="action === 'overwrite'" v-model="target" :aria-label="t('Effects.preset')" class="control w-full">
        <option v-for="p in effects.saved" :key="p.id" :value="p.id">
          {{ p.name }}
        </option>
      </select>
      <template v-else>
        <input v-model="label" maxlength="32" required :aria-label="t('Effects.name')" :placeholder="t('Effects.name')" class="control w-full">
        <p v-if="duplicate" class="mt-2 text-red-500">
          {{ t('Effects.duplicate') }}
        </p>
      </template>
      <div class="mt-5 flex justify-end gap-3">
        <button type="button" class="cursor-pointer px-2" @click="open = false">
          {{ t('Effects.cancel') }}
        </button>
        <button
          class="cursor-pointer rounded-lg bg-blue-500 px-4 py-2 text-white disabled:opacity-40"
          :disabled="(action === 'save' || action === 'rename') && (!label.trim() || duplicate)"
        >
          {{ t('Effects.confirm') }}
        </button>
      </div>
    </form>
  </AppDialog>
</template>

<style scoped>
.control {
  padding: 0 10px;
  height: 36px;
  background: transparent;
  border: 1px solid #94a3b866;
  border-radius: 9px;
}
.tool {
  cursor: pointer;
  display: grid;
  place-items: center;
  width: 34px;
  height: 36px;
  border-radius: 9px;
}
.tool:hover {
  color: #3b82f6;
  background: #3b82f61a;
}
</style>
