<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import NotificationPanel from './NotificationPanel.vue'

const { userId } = defineProps<{ userId: string }>()
const visible = defineModel<boolean>({ required: true })

const auth = useAuthStore()
const queryClient = useQueryClient()

function onUnreadCountChange(count: number) {
  if (auth.user?.id === userId)
    queryClient.setQueryData(['notificationUnreadCount', userId], { count })
}
</script>

<template>
  <AppDialog v-model="visible" :title="t('NotificationBell.inbox')" size="md">
    <NotificationPanel @unread-count-change="onUnreadCountChange" @navigate="visible = false" />
  </AppDialog>
</template>
