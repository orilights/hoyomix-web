<script setup lang="ts">
import { toast } from 'vue-sonner'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'

const auth = useAuthStore()
const { user, isLoggedIn } = storeToRefs(auth)
const showChangePassword = ref(false)
const showChangeName = ref(false)

function getInitial(): string {
  return user.value?.name?.charAt(0).toUpperCase() ?? '?'
}

async function logout() {
  await auth.logout()
  toast.success(t('Settings.signed_out'))
}
</script>

<template>
  <section id="settings-account" class="scroll-mt-32 grid gap-4 border-t border-gray-200 dark:border-gray-700 py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8" aria-labelledby="settings-account-heading">
    <h2 id="settings-account-heading" class="font-bold text-xl">
      {{ t('Settings.account') }}
    </h2>
    <div class="min-w-0">
      <div v-if="isLoggedIn" class="bg-white/60 dark:bg-[var(--theme-surface)]/60 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div class="flex items-center gap-4">
          <div class="size-14 rounded-full overflow-hidden shrink-0 flex items-center justify-center">
            <LazyImg
              v-if="user?.image"
              class="size-full rounded-full"
              :src="user.image"
              :alt="user.name"
            />
            <div v-else class="size-full bg-blue-500 flex items-center justify-center text-white text-xl font-medium">
              {{ getInitial() }}
            </div>
          </div>
          <div class="min-w-0 flex-1">
            <p class="font-medium truncate">
              {{ user?.name }}
            </p>
            <p class="text-sm text-gray-500 dark:text-gray-400 truncate mt-0.5">
              {{ user?.email }}
            </p>
          </div>
        </div>
        <div class="flex gap-2 mt-4">
          <AppButton
            @click="showChangeName = true"
          >
            {{ t('Settings.change_username') }}
          </AppButton>
          <AppButton
            @click="showChangePassword = true"
          >
            {{ t('Settings.change_password') }}
          </AppButton>
          <AppButton
            variant="danger"
            @click="logout"
          >
            {{ t('Settings.sign_out') }}
          </AppButton>
        </div>
      </div>
      <div v-else>
        <AppButton
          @click="auth.openAuthDialog()"
        >
          {{ t('DesktopSidebar.sign_in') }}
        </AppButton>
      </div>
    </div>
  </section>

  <ChangePasswordDialog v-model="showChangePassword" />
  <ChangeUsernameDialog v-model="showChangeName" />
</template>
