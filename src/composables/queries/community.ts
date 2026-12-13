import type { EditRequestParams } from '@/types/edit-request'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { getCommentRepliesApi, getCommentThreadsApi } from '@/api/comment'
import { getEmoticonsApi } from '@/api/emoticon'
import { getEditRequestApi, getMyEditRequestsApi } from '@/api/music'
import { getNotificationUnreadCountApi } from '@/api/notification'
import { getUserNameAvailabilityApi } from '@/api/user'
import { useAuthStore } from '@/store/auth'

function userNameAvailabilityOptions(name: string) {
  return {
    queryKey: ['userNameAvailability', name] as const,
    queryFn: () => getUserNameAvailabilityApi(name),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  }
}

export function useUserNameAvailabilityQuery(name: Ref<string | null>) {
  const client = useQueryClient()
  const query = useQuery(computed(() => ({
    ...userNameAvailabilityOptions(name.value ?? ''),
    enabled: name.value !== null,
  })))
  return {
    ...query,
    checkName: (value: string) => client.fetchQuery(userNameAvailabilityOptions(value)),
  }
}

export function useEmoticonsQuery(enabled: Ref<boolean> = ref(true)) {
  return useQuery({
    queryKey: ['emoticons'],
    queryFn: getEmoticonsApi,
    enabled,
  })
}

export function useMyEditRequestsQuery(params: Ref<EditRequestParams>, enabled: Ref<boolean> = ref(true)) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['editRequests', auth.user?.id ?? null, params.value]),
    queryFn: () => getMyEditRequestsApi(params.value),
    enabled: computed(() => !auth.isPending && auth.isLoggedIn && enabled.value),
    staleTime: 0,
  })
}

export function useEditRequestQuery(id: Ref<number | null>) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['editRequestDetail', auth.user?.id ?? null, id.value]),
    queryFn: () => getEditRequestApi(id.value!),
    enabled: computed(() => !auth.isPending && auth.isLoggedIn && id.value !== null),
    staleTime: 0,
  })
}

export function useNotificationUnreadCountQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: computed(() => ['notificationUnreadCount', auth.user?.id ?? null]),
    queryFn: getNotificationUnreadCountApi,
    enabled: computed(() => auth.isLoggedIn && !auth.isPending),
    refetchInterval: 60 * 1000,
    staleTime: 30 * 1000,
    // 未读计数轮询失败时静默处理，避免反复打扰用户
    retry: false,
  })
}

export function useCommentThreadsQuery(
  postId: Ref<string | null>,
  userId: Ref<string | null>,
  page: Ref<number>,
) {
  return useQuery({
    queryKey: computed(() => ['commentThreads', postId.value, page.value, userId.value]),
    queryFn: () => getCommentThreadsApi(postId.value!, page.value),
    enabled: computed(() => !!postId.value),
    staleTime: 1000 * 30,
  })
}

export function useCommentRepliesQuery(
  threadId: Ref<string | null>,
  postId: Ref<string | null>,
  page: Ref<number>,
  userId: Ref<string | null>,
  enabled?: Ref<boolean>,
) {
  return useQuery({
    queryKey: computed(() => ['commentReplies', postId.value, threadId.value, page.value, userId.value]),
    queryFn: () => getCommentRepliesApi(threadId.value!, postId.value!, page.value),
    enabled: computed(() => !!threadId.value && !!postId.value && (enabled?.value ?? true)),
    staleTime: 1000 * 30,
  })
}
