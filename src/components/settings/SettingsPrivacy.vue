<script setup lang="ts">
import { toast } from 'vue-sonner'
import { changePreference } from '@/api/listening'
import { useListeningQuery } from '@/composables/queries'
import { t } from '@/i18n'
import { useAuthStore } from '@/store/auth'
import { account, participating, playStatsEnabled, setParticipation } from '@/utils/listening-queue'

const auth = useAuthStore()
const { refetch, isError } = useListeningQuery()
const busy = ref(false)
const confirmOpen = ref(false)
const clearing = ref(false)
watch(
  () => account.value?.version,
  () => {
    confirmOpen.value = false
  },
)
async function change(clear = false, confirmed = false) {
  const p = account.value
  if (!playStatsEnabled.value || !p || busy.value)
    return
  if (p.enabled && !confirmed) {
    clearing.value = clear
    confirmOpen.value = true
    return
  }
  confirmOpen.value = false
  busy.value = true
  try {
    const result = await changePreference(p.version, clear ? undefined : !p.enabled)
    if (playStatsEnabled.value && auth.user?.id === p.uid)
      account.value = { ...result, uid: p.uid }
    try {
      localStorage.setItem('listening.refresh', String(Date.now()))
    }
    catch {}
    toast.success(t('Privacy.saved'))
  }
  catch {
    toast.error(t('Privacy.failed'))
  }
  finally {
    if (playStatsEnabled.value)
      await refetch()
    busy.value = false
  }
}
</script>

<template>
  <section
    id="settings-privacy"
    class="scroll-mt-32 grid gap-4 border-t border-gray-200 dark:border-gray-700 py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-8"
  >
    <h2 class="font-bold text-xl">
      {{ t('Privacy.title') }}
    </h2>
    <div class="space-y-5">
      <div
        v-for="kind in auth.isLoggedIn ? ['experience', 'personal'] : ['experience']"
        :key="kind"
      >
        <div class="flex items-center justify-between gap-3">
          <span :id="kind" class="font-medium">{{
            kind === 'experience' ? t('Privacy.plan') : t('Privacy.personal')
          }}</span>
          <AppButton v-if="kind === 'personal' && !account && isError" @click="refetch()">
            {{ t('Privacy.retry') }}
          </AppButton>
          <span v-else-if="kind === 'personal' && !account">{{ t('Settings.reading') }}</span>
          <button
            v-else
            type="button"
            role="switch"
            :aria-labelledby="kind"
            :aria-checked="kind === 'experience' ? participating : account?.enabled"
            :disabled="kind === 'personal' && busy"
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-50"
            :class="
              (kind === 'experience' ? participating : account?.enabled)
                ? 'bg-blue-500'
                : 'bg-gray-300 dark:bg-gray-600'
            "
            @click="kind === 'experience' ? setParticipation(!participating) : change()"
          >
            <span
              class="inline-block size-5 rounded-full bg-white shadow transition-transform"
              :class="
                (kind === 'experience' ? participating : account?.enabled)
                  ? 'translate-x-5'
                  : 'translate-x-0'
              "
            />
          </button>
        </div>
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
          {{ kind === 'experience' ? t('Privacy.planHint') : t('Privacy.personalHint') }}
        </p>
        <AppButton
          v-if="kind === 'personal' && account?.enabled"
          class="mt-3"
          :disabled="busy"
          @click="change(true)"
        >
          {{ t('Privacy.clear') }}
        </AppButton>
      </div>
    </div>
    <AppDialog v-model="confirmOpen" :title="t('Privacy.personal')">
      <div class="p-5">
        {{ t(clearing ? 'Privacy.reset' : 'Privacy.stop') }}
      </div>
      <div class="flex justify-end gap-2 p-4">
        <AppButton @click="confirmOpen = false">
          {{ t('AlbumPickerDialog.cancel') }}
        </AppButton><AppButton @click="change(clearing, true)">
          {{ t('AlbumPickerDialog.confirm') }}
        </AppButton>
      </div>
    </AppDialog>
  </section>
</template>
