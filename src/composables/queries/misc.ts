import { useQuery } from '@tanstack/vue-query'
import { getChangelog, getNotice } from '@/api/misc'
import { fetchAppConfig } from '@/api/music'

export function useAppConfigQuery() {
  return useQuery({
    queryKey: ['appConfig'],
    queryFn: () => fetchAppConfig(),
    refetchInterval: 5 * 60 * 1000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
}

export function useChangelogQuery() {
  return useQuery({
    queryKey: ['changelog'],
    queryFn: () => getChangelog(),
    staleTime: 1000 * 60 * 60,
  })
}

export function useNoticeQuery() {
  return useQuery({
    queryKey: ['notice'],
    queryFn: getNotice,
    staleTime: 1000 * 60 * 60,
  })
}
