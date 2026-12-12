import { usePendingEditRequest } from './usePendingEditRequest'

export function usePendingSongEditRequest(songId: Ref<number>, visible?: Ref<boolean>) {
  return usePendingEditRequest('song', songId, visible)
}
