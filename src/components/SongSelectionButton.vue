<script setup lang="ts">
import { t } from '@/i18n'

defineProps<{ active: boolean }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <Tooltip placement="top" theme="light" :content="t('PlaylistActions.toggle_multiple_selection')">
    <AppButton
      :aria-pressed="active"
      :class="{ 'bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-500/25': active }"
      @click="$emit('toggle')"
    >
      <LucideListChecks class="size-4" />{{ t('PlaylistActions.select_multiple') }}
    </AppButton>
  </Tooltip>
</template>
