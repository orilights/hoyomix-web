<script setup lang="ts">
defineProps<{ label: string }>()
const checked = defineModel<boolean>({ required: true })
</script>

<template>
  <button
    type="button" role="switch" :aria-label="label" :aria-checked="checked"
    class="inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors"
    :class="checked ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'"
    @click="checked = !checked"
  >
    <span class="size-5 rounded-full bg-white shadow transition-transform" :class="{ 'translate-x-5': checked }" />
  </button>
</template>
