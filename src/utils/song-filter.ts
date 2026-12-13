import type { LocationQuery } from 'vue-router'
import type { SongFilterParams } from '@/types/song-filter'

function ids(value: unknown) {
  if (typeof value !== 'string')
    return []
  return [...new Set(value.split(',').filter(s => /^\d+$/.test(s)).map(Number).filter(n => n > 0 && Number.isSafeInteger(n)))].sort((a, b) => a - b)
}

function date(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return ''
  const d = new Date(value)
  return Number.isFinite(d.getTime()) && d.toISOString().startsWith(value) ? value : ''
}

function readRoles(raw: unknown, artistIds: number[]): Record<number, string> {
  if (typeof raw !== 'string')
    return {}
  try {
    const roles = JSON.parse(raw)
    if (!roles || typeof roles !== 'object' || Array.isArray(roles))
      return {}
    return Object.fromEntries(artistIds.filter(id => typeof roles[id] === 'string' && roles[id]).map(id => [id, roles[id]]))
  }
  catch {
    return {}
  }
}

export function readSongFilter(q: LocationQuery = {}): SongFilterParams {
  const artistIds = ids(q.artistIds)
  return {
    name: typeof q.name === 'string' ? q.name.trim() : '',
    productIds: ids(q.productIds),
    dateFrom: date(q.dateFrom),
    dateTo: date(q.dateTo),
    mapIds: ids(q.mapIds),
    artistIds,
    artistRoles: readRoles(q.artistRoles, artistIds),
    artistMode: q.artistMode === 'all' ? 'all' : 'any',
    tagIds: ids(q.tagIds),
    tagMode: q.tagMode === 'any' ? 'any' : 'all',
    sort: q.sort === 'album_asc' ? 'album_asc' : 'album_desc',
  }
}

export function songFilterQuery(filter: SongFilterParams, page = 1) {
  const defaults = readSongFilter()
  const query: Record<string, string> = {}
  for (const key of Object.keys(filter) as (keyof SongFilterParams)[]) {
    const value = filter[key]
    if (Array.isArray(value)) {
      if (value.length)
        query[key] = [...new Set(value)].sort((a, b) => a - b).join(',')
    }
    else if (typeof value === 'object') {
      if (Object.keys(value).length)
        query[key] = JSON.stringify(value)
    }
    else if (value && value !== defaults[key]) {
      query[key] = value
    }
  }
  if (page > 1)
    query.page = String(page)
  return query
}
