import { useQuery } from '@tanstack/vue-query'
import { getChangelog, getNotice } from '@/api/misc'
import { fetchAppConfig } from '@/api/music'

export function useAppConfigQuery() {
  return useQuery({
    queryKey: ['appConfig'],
    queryFn: () => fetchAppConfig(),
    staleTime: Infinity,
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
