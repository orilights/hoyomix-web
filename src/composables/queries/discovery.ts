import type { ContributionRankingPeriod, MapSongsParams, MapSongsSort, RankingPeriod } from '@/types/core'
import type { EditResourceType } from '@/types/edit-request'
import type { SearchType } from '@/types/search'
import type { SongFilterParams } from '@/types/song-filter'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { getAlbumsByTagApi, getContributionRankingApi, getContributionsApi, getFilteredSongsApi, getFilteredSongsPlaybackApi, getMapPlaybackApi, getMapSongsApi, getMapTreeApi, getRankingApi, getSearchApi, getSearchPageApi } from '@/api/music'

export function useSearchQuery(
  keyword: Ref<string>,
  type: Ref<SearchType | undefined>,
) {
  return useQuery({
    queryKey: computed(() => ['search', keyword.value, type.value]),
    queryFn: () => getSearchApi(keyword.value, type.value, 10),
    enabled: computed(() => !!keyword.value.trim()),
    staleTime: 1000 * 30,
  })
}

export function useSearchPageQuery(keyword: Ref<string>, type: Ref<SearchType | undefined>, page: Ref<number>) {
  return useQuery({
    queryKey: computed(() => ['searchPage', keyword.value, type.value, page.value, 20]),
    queryFn: () => getSearchPageApi(keyword.value, type.value, page.value, 20),
    enabled: computed(() => !!keyword.value.trim()),
    staleTime: 1000 * 30,
  })
}

export function useTagAlbumsQuery(tagType: string, tagName: Ref<string | null>, enabled?: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => ['tagAlbums', tagType, tagName.value]),
    queryFn: () => getAlbumsByTagApi(tagType, tagName.value!),
    enabled: computed(() => !!tagType && !!tagName.value && (enabled?.value ?? true)),
  })
}

export function useFilteredSongsQuery(filter: Ref<SongFilterParams>, page: Ref<number>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => ['filteredSongs', filter.value, page.value] as const),
    queryFn: ({ queryKey: [, params, current] }) => getFilteredSongsApi(params, current),
    enabled,
  })
}

export function useFilteredSongsPlaybackQuery() {
  return useMutation({ mutationFn: getFilteredSongsPlaybackApi })
}

export function useMapTreeQuery(game: Ref<string>, enabled: Ref<boolean>, withSongCounts = false) {
  return useQuery({
    queryKey: computed(() => ['mapTree', game.value, withSongCounts]),
    queryFn: () => getMapTreeApi(game.value, withSongCounts),
    enabled: computed(() => enabled.value && !!game.value),
  })
}

export function useMapSongsQuery(id: Ref<number | null>, params: Ref<MapSongsParams>) {
  return useQuery({
    queryKey: computed(() => ['mapSongs', id.value, params.value]),
    queryFn: () => getMapSongsApi(id.value!, params.value),
    enabled: computed(() => id.value !== null && params.value.game === 'genshin'),
  })
}

export function useMapPlaybackQuery() {
  return useMutation({
    mutationFn: ({ id, game, includeChildren, sort }: { id: number, game: string, includeChildren: boolean, sort: MapSongsSort }) => getMapPlaybackApi(id, game, includeChildren, sort),
  })
}

export function useContributionsQuery(id: Ref<number | null>, type: Ref<EditResourceType>) {
  return useQuery({
    queryKey: computed(() => ['contributions', type.value, id.value]),
    queryFn: () => getContributionsApi(id.value!, type.value),
    enabled: computed(() => !!id.value),
  })
}

export function useContributionRankingQuery(period: Ref<ContributionRankingPeriod>) {
  return useQuery({
    queryKey: computed(() => ['contributionRanking', period.value]),
    queryFn: () => getContributionRankingApi(period.value),
    staleTime: 60_000,
  })
}

export function useRankingQuery(period: Ref<RankingPeriod>, date: Ref<string>, productId: Ref<number | undefined>) {
  return useQuery(computed(() => {
    const currentPeriod = period.value
    const currentDate = currentPeriod === 'all' ? undefined : date.value || undefined
    const currentProductId = productId.value
    return {
      queryKey: ['ranking', currentPeriod, currentDate, currentProductId],
      queryFn: () => getRankingApi(currentPeriod, currentDate, currentProductId),
      staleTime: 60_000,
    }
  }))
}
