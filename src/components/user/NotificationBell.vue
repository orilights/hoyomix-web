<script setup lang="ts">
import { useNotificationUnreadCountQuery } from '@/composables/queries'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'

const auth = useAuthStore()
const userId = computed(() => auth.user?.id)

const showNotificationDialog = ref(false)

const { data: unreadCountData } = useNotificationUnreadCountQuery()
watch(userId, () => {
  showNotificationDialog.value = false
})

const hasUnread = computed(() => (unreadCountData.value?.count ?? 0) > 0)
</script>

<template>
  <Tooltip v-if="userId" :content="t('NotificationBell.inbox')" placement="bottom" align="center">
    <AppButton
      icon-only
      shape="pill"
      class="relative"
      :aria-label="t('NotificationBell.inbox')"
      @click="showNotificationDialog = true"
    >
      <LucideBell class="size-4.5" />
      <span
        v-if="hasUnread"
        class="absolute -top-0.5 -right-0.5 size-2 bg-red-500 rounded-full ring-2 ring-white pointer-events-none"
      />
    </AppButton>
  </Tooltip>
  <NotificationDialog v-if="userId" :key="userId" v-model="showNotificationDialog" :user-id="userId" />
</template>
