<script setup lang="ts">
import { useCountdown } from '@vueuse/core'
import { useLocalizedText } from '@/composables/useLocalizedText'
import { t } from '@/i18n'
import { authClient } from '@/utils/auth-client'
import { getAuthErrorMessage } from '@/utils/auth-error'

const props = defineProps<{ email: string, submit?: boolean }>()
const router = useRouter()
const pending = ref(false)
const errorMsg = useLocalizedText()
const { remaining, start } = useCountdown(0)
const controller = new AbortController()
onScopeDispose(() => controller.abort())

async function resend() {
  if (!props.email || pending.value || remaining.value)
    return
  pending.value = true
  errorMsg.value = ''
  try {
    const { error } = await authClient.sendVerificationEmail({
      email: props.email,
      callbackURL: `${window.location.origin}${router.resolve({ name: 'EmailVerified' }).href}`,
    }, { signal: controller.signal })
    if (controller.signal.aborted)
      return
    if (error)
      errorMsg.value = () => error.status === 429 ? t('auth_error.too_many_requests_please_try_again_later') : getAuthErrorMessage(error)
    else
      start(60)
  }
  catch {
    errorMsg.value = () => t('auth_error.unable_to_complete_the_action_please_try_again_later')
  }
  finally {
    pending.value = false
  }
}

defineExpose({ resend })
</script>

<template>
  <div class="text-sm">
    <p v-if="errorMsg" role="alert" class="text-red-500">
      {{ errorMsg }}
    </p>
    <p v-if="remaining" role="status" class="text-gray-500 dark:text-gray-400">
      {{ t('AuthDialog.verification_requested') }}
    </p>
    <button
      :type="submit ? 'submit' : 'button'"
      class="cursor-pointer text-blue-500 hover:text-blue-600 disabled:cursor-default disabled:opacity-60"
      :disabled="pending || !!remaining || !email"
      @click="!submit && resend()"
    >
      {{ pending ? t('AuthDialog.sending') : t('AuthDialog.resend_verification') }}<span v-if="remaining"> ({{ remaining }}s)</span>
    </button>
  </div>
</template>
