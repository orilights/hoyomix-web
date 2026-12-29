import { useQuery } from '@tanstack/vue-query'
import { preference } from '@/api/listening'
import { useAuthStore } from '@/store/auth'
import { account, initQueue, playStatsEnabled } from '@/utils/listening-queue'

export function useListeningQuery() {
  const auth = useAuthStore()
  const query = useQuery({
    queryKey: computed(() => ['listening', auth.user?.id]),
    queryFn: preference,
    enabled: computed(() => playStatsEnabled.value && auth.isLoggedIn),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 60000,
    refetchOnWindowFocus: true,
  })
  return query
}
export function useListeningSync(enabled: () => boolean) {
  const auth = useAuthStore()
  const q = useListeningQuery()
  watch(enabled, (on, _, onCleanup) => {
    playStatsEnabled.value = on
    if (!on)
      return
    const controller = new AbortController()
    initQueue(controller.signal)
    window.addEventListener('listening-refresh', () => {
      if (auth.isLoggedIn)
        void q.refetch()
    }, { signal: controller.signal })
    onCleanup(() => {
      controller.abort()
      playStatsEnabled.value = false
    })
  }, { immediate: true, flush: 'sync' })
  watchEffect(
    () => {
      account.value = playStatsEnabled.value && q.data.value?.uid === auth.user?.id ? q.data.value : undefined
    },
    { flush: 'sync' },
  )
}
