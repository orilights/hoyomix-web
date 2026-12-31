import { apiBase } from '@/constants'
import { fetchJson, fetchJsonMutation } from '@/utils/fetch'

export interface Preference {
  uid: string
  version: string
  enabled: boolean
}
export function preference(existingOnly: boolean) {
  return fetchJson<Preference | null>(`${apiBase}/me/listening-settings${existingOnly ? '?existing=true' : ''}`)
}
export function changePreference(version: string, enabled?: boolean) {
  return enabled === undefined
    ? fetchJsonMutation<Omit<Preference, 'uid'>>(`${apiBase}/me/listens`, 'DELETE', { version })
    : fetchJsonMutation<Omit<Preference, 'uid'>>(`${apiBase}/me/listening-settings`, 'PUT', {
        version,
        enabled,
      })
}
export type Channel = 'stats/plays' | 'stats/insights' | 'me/listens'
export async function submit(channel: Channel, body: unknown) {
  const ctrl = new AbortController()
  const timeout = setTimeout(() => ctrl.abort(), 10000)
  try {
    const res = await fetch(`${apiBase}/${channel}`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
      credentials: channel === 'me/listens' ? 'include' : 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      keepalive: true,
      signal: ctrl.signal,
    })
    return res.status
  }
  finally {
    clearTimeout(timeout)
  }
}
