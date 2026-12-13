import { refDebounced } from '@vueuse/core'
import { useUserNameAvailabilityQuery } from '@/composables/queries'
import { t } from '@/i18n'

// Keep these validation rules aligned with user-server's user-name.schema.ts.
const disallowedCharacters = /[^\p{L}\p{Nd}\p{Mn}\p{Mc}_]/u
const invisibleCharacters = /\p{Default_Ignorable_Code_Point}/u
const detachedMarks = /(?:^|_)[\p{Mn}\p{Mc}]/u
const reservedName = /^(?:admin|administrator|root|system|support|official|管理员|超级管理员|系统|官方|客服)$/i

function getUserNameValidationError(name: string): string | null {
  if (!name.length)
    return t('user_name.username_is_required')
  const length = Array.from(name).length
  if (length < 2)
    return t('user_name.username_must_contain_at_least_2_characters')
  if (length > 32)
    return t('user_name.username_cannot_exceed_32_characters')
  if (disallowedCharacters.test(name) || invisibleCharacters.test(name))
    return t('user_name.username_can_only_contain_letters_numbers_and_underscores')
  if (detachedMarks.test(name))
    return t('user_name.combining_marks_must_follow_a_letter_or_number')
  if (!/[\p{L}\p{Nd}]/u.test(name))
    return t('user_name.username_cannot_consist_only_of_underscores')
  if (reservedName.test(name))
    return t('user_name.this_username_is_reserved_please_choose_another')
  return null
}

export function useUserNameValidation(name: Ref<string>, enabled: Ref<boolean>, originalName: Ref<string | undefined> = ref(undefined)) {
  const attempted = ref(false)
  const serverError = shallowRef<{ name: string, message: string | (() => string) } | null>(null)
  const unchanged = computed(() => originalName.value !== undefined && name.value === originalName.value)
  const formatError = computed(() => unchanged.value ? null : getUserNameValidationError(name.value))
  const candidate = computed(() => enabled.value && !unchanged.value && !formatError.value ? name.value : null)
  const debounced = refDebounced(candidate, 350)
  const queryName = computed(() => candidate.value === debounced.value ? candidate.value : null)
  const query = useUserNameAvailabilityQuery(queryName)
  const result = computed(() => candidate.value && query.data.value?.name === candidate.value ? query.data.value : null)
  const checking = computed(() => candidate.value !== null && (queryName.value !== candidate.value || query.isFetching.value))
  const error = computed(() => {
    if (!enabled.value || unchanged.value || (!name.value && !attempted.value))
      return ''
    if (serverError.value?.name === name.value)
      return typeof serverError.value.message === 'function' ? serverError.value.message() : serverError.value.message
    if (formatError.value)
      return formatError.value
    if (result.value?.available === false)
      return t('useUserNameValidation.this_username_is_already_taken')
    if (!checking.value && query.isError.value)
      return t('useUserNameValidation.unable_to_check_username_availability_please_try_again')
    return ''
  })
  const message = computed(() => {
    if (!enabled.value || unchanged.value)
      return ''
    if (error.value)
      return error.value
    if (checking.value)
      return t('useUserNameValidation.checking_username')
    if (result.value?.available)
      return t('useUserNameValidation.username_is_available')
    return t('useUserNameValidation.232_characters_letters_in_any_language_numbers_and_underscores')
  })

  watch([name, enabled, originalName], () => {
    serverError.value = null
    attempted.value = false
  }, { flush: 'sync' })

  function setServerError(message: string | (() => string)) {
    serverError.value = { name: name.value, message }
  }

  async function confirmAvailable() {
    attempted.value = true
    serverError.value = null
    if (unchanged.value)
      return true
    if (formatError.value)
      return false
    const requested = name.value
    const original = originalName.value
    try {
      const response = await query.checkName(requested)
      if (!enabled.value || name.value !== requested || originalName.value !== original)
        return false
      if (!response.available) {
        setServerError(() => t('useUserNameValidation.this_username_is_already_taken'))
        return false
      }
      return true
    }
    catch {
      if (enabled.value && name.value === requested)
        setServerError(() => t('useUserNameValidation.unable_to_check_username_availability_please_try_again'))
      return false
    }
  }

  return { message, error, checking, unchanged, confirmAvailable, setServerError }
}
