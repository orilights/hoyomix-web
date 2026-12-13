import type { AlbumListItemInfo, AppConfigResponse, MapSongsSort, PlaylistSongItem, ProductListItemInfo } from '@/types/core'
import { defineStore } from 'pinia'
import { addFavoriteApi, addPlaylistFavoriteApi, getAllFavoritesApi, getFavoritePlaylistsApi, removeFavoriteApi, removePlaylistFavoriteApi } from '@/api/music'
import { sidebarNavigation } from '@/constants/sidebar'
import { LocalizedError } from '@/i18n/error'
import { queryClient } from '@/utils/query-client'

export const useMainStore = defineStore('main', {
  state: () => ({
    configuredProducts: [] as ProductListItemInfo[],
    albumList: [] as AlbumListItemInfo[],
    backgroundUrl: '',
    showSearch: false,
    albumLayoutMap: {} as Record<string, 'grid' | 'list'>,
    regionSongsSort: 'region' as MapSongsSort,
    sidebarOrder: [] as string[],
    sidebarHiddenItems: [] as string[],
    // 随机播放列表
    randomPlaylistMode: 'random' as 'random' | 'album',
    randomPlaylistLimit: 20,
    randomPlaylistMinDuration: 0,
    randomPlaylistProducts: [] as string[],
    randomPlaylistDateFrom: '',
    randomPlaylistDateTo: '',
    randomPlaylistExcludeAlbums: [] as number[],
    randomPlaylistExcludeInstrumental: false,
    randomPlaylistAlbums: [] as number[],
    randomPlaylist: [] as PlaylistSongItem[],
    // 收藏
    favoriteSongIds: [] as number[],
    favoriteAlbumIds: [] as number[],
    pendingAlbumFavorites: [] as number[],
    favoritesRevision: 0,
    favoritePlaylistIds: [] as string[],
  }),
  getters: {
    orderedSidebarItems: (state) => {
      const items = new Map(sidebarNavigation.map(item => [item.name, item]))
      // 新菜单没有已保存的位置，按默认顺序追加。
      return [...new Set([...state.sidebarOrder, ...items.keys()])]
        .map(name => items.get(name))
        .filter(item => item !== undefined)
    },
    visibleSidebarItems(): typeof sidebarNavigation {
      return this.orderedSidebarItems.filter(item => item.required || !this.sidebarHiddenItems.includes(item.name))
    },
    // 所有游戏列表使用全库曲目数，同数时稳定保留配置顺序。
    productList: (state) => {
      const products = state.configuredProducts.map(product => ({ ...product, albumCount: 0, songCount: 0 }))
      const byName = new Map(products.map(product => [product.name, product]))
      for (const album of state.albumList) {
        const product = byName.get(album.productName)
        if (product) {
          product.albumCount++
          product.songCount += album.songCount
        }
      }
      return products.sort((a, b) => b.songCount - a.songCount)
    },
    // 艺术家、视频来源和已选游戏只包含部分产品，未配置的条目保留在末尾。
    sortProductKeys(): <T extends string | number>(keys: readonly T[]) => T[] {
      const order = new Map<string | number, number>()
      this.productList.forEach(({ productId, name, alias }, index) => {
        order.set(productId, index)
        order.set(name, index)
        order.set(alias, index)
      })
      const rank = (key: string | number) => order.get(key) ?? order.size
      return keys => [...keys].sort((a, b) => rank(a) - rank(b))
    },
    // 产品 alias（如 genshin）→ 产品名称（如 原神）
    productNameMap: state =>
      Object.fromEntries(state.configuredProducts.map(p => [p.alias, p.name] as const)),
    // 产品名称（如 原神）→ 产品 alias（如 genshin）
    productAliasMap: state =>
      Object.fromEntries(state.configuredProducts.map(p => [p.name, p.alias] as const)),
  },
  actions: {
    moveSidebarItem(name: string, offset: -1 | 1) {
      const order = this.orderedSidebarItems.map(item => item.name)
      const index = order.indexOf(name)
      const target = index + offset
      if (index === -1 || target < 0 || target >= order.length)
        return

      order.splice(index, 1)
      order.splice(target, 0, name)
      this.sidebarOrder = order
    },
    toggleSidebarItem(name: string) {
      const item = sidebarNavigation.find(item => item.name === name)
      if (!item || item.required)
        return

      this.sidebarHiddenItems = this.sidebarHiddenItems.includes(name)
        ? this.sidebarHiddenItems.filter(hidden => hidden !== name)
        : [...this.sidebarHiddenItems, name]
    },
    setBackground(url = '') {
      this.backgroundUrl = url
    },
    setAppConfig(data: AppConfigResponse) {
      this.configuredProducts = data.products
    },
    setAlbumLayout(key: string, layout: 'grid' | 'list') {
      this.albumLayoutMap[key] = layout
    },
    clearFavorites() {
      this.favoritesRevision++
      this.favoriteAlbumIds = []
      this.pendingAlbumFavorites = []
      this.favoriteSongIds = []
      this.favoritePlaylistIds = []
    },
    async fetchFavoriteSongs() {
      const revision = this.favoritesRevision
      try {
        const res = await getAllFavoritesApi()
        if (revision === this.favoritesRevision)
          this.favoriteSongIds = res.songIds
      }
      catch {
        if (revision === this.favoritesRevision)
          this.favoriteSongIds = []
      }
    },
    async addFavoriteSong(songId: number) {
      if (this.favoriteSongIds.includes(songId))
        return
      const revision = this.favoritesRevision
      this.favoriteSongIds.push(songId)
      try {
        await addFavoriteApi(songId)
        void queryClient.invalidateQueries({ queryKey: ['myPlaylists'] })
      }
      catch {
        if (revision === this.favoritesRevision)
          this.favoriteSongIds = this.favoriteSongIds.filter(id => id !== songId)
        throw new LocalizedError('main.failed_to_save_favorite')
      }
    },
    async removeFavoriteSong(songId: number) {
      if (!this.favoriteSongIds.includes(songId))
        return
      const revision = this.favoritesRevision
      this.favoriteSongIds = this.favoriteSongIds.filter(id => id !== songId)
      try {
        await removeFavoriteApi(songId)
        void queryClient.invalidateQueries({ queryKey: ['myPlaylists'] })
      }
      catch {
        if (revision === this.favoritesRevision)
          this.favoriteSongIds.push(songId)
        throw new LocalizedError('main.failed_to_remove_favorite')
      }
    },
    async fetchFavoritePlaylists() {
      const revision = this.favoritesRevision
      try {
        const res = await getFavoritePlaylistsApi()
        if (revision === this.favoritesRevision)
          this.favoritePlaylistIds = res.items.map(item => item.id)
      }
      catch {
        if (revision === this.favoritesRevision)
          this.favoritePlaylistIds = []
      }
    },
    async addFavoritePlaylist(id: string) {
      if (this.favoritePlaylistIds.includes(id))
        return
      const revision = this.favoritesRevision
      this.favoritePlaylistIds.push(id)
      try {
        await addPlaylistFavoriteApi(id)
        void queryClient.invalidateQueries({ queryKey: ['favoritePlaylists'] })
      }
      catch {
        if (revision === this.favoritesRevision)
          this.favoritePlaylistIds = this.favoritePlaylistIds.filter(pid => pid !== id)
        throw new LocalizedError('main.failed_to_save_favorite')
      }
    },
    async removeFavoritePlaylist(id: string) {
      if (!this.favoritePlaylistIds.includes(id))
        return
      const revision = this.favoritesRevision
      this.favoritePlaylistIds = this.favoritePlaylistIds.filter(pid => pid !== id)
      try {
        await removePlaylistFavoriteApi(id)
        void queryClient.invalidateQueries({ queryKey: ['favoritePlaylists'] })
      }
      catch {
        if (revision === this.favoritesRevision)
          this.favoritePlaylistIds.push(id)
        throw new LocalizedError('main.failed_to_remove_favorite')
      }
    },
  },
  persist: {
    pick: ['albumLayoutMap', 'regionSongsSort', 'sidebarOrder', 'sidebarHiddenItems', 'randomPlaylistMode', 'randomPlaylistLimit', 'randomPlaylistMinDuration', 'randomPlaylistProducts', 'randomPlaylistDateFrom', 'randomPlaylistDateTo', 'randomPlaylistExcludeAlbums', 'randomPlaylistExcludeInstrumental', 'randomPlaylistAlbums', 'randomPlaylist'],
  },
})
