import type { AudioQuality, FullscreenCoverShape, LyricsSource, MobileFullscreenLayout, PlaylistItem, PlayMode, SongListPlayBehavior, SongMediaItem } from '@/types/player'
import type { SleepTimerPreferences } from '@/utils/sleep-timer'
import { defineStore } from 'pinia'
import { toast } from 'vue-sonner'
import { getLyricsApi, getSongMediaApi } from '@/api/music'
import { defaultLyricsDisplay } from '@/constants'
import { t } from '@/i18n'
import * as listening from '@/utils/listening'
import { selectLyricProvider } from '@/utils/lyric'
import { clearMediaSession, configureMediaSession, setMediaPlaybackState, setMediaPosition, updateMediaSession } from '@/utils/media-session'
import { getAudioPlayer } from '@/utils/player'
import { adjacentSong, indexAfterMove, nextInsertion } from '@/utils/player-queue'
import { parseSongMediaResponse, playbackSource, selectMediaUrlsWithSource } from '@/utils/player-utils'
import { queryClient } from '@/utils/query-client'
import { createShuffleState, getShuffleNextId, getShufflePrevId, normalizeShuffleState, queueShuffleNext, recordShuffleSong } from '@/utils/shuffle'
import { checkSleepTimer, consumeSleepTimerSong, startSleepTimer as createRunningSleepTimer, createSleepTimerState, normalizeSleepTimerPreferences } from '@/utils/sleep-timer'
import { useMediaSourceStore } from './media-source'
import { usePlayHistoryStore } from './play-history'
import { createPlayerPreferences, normalizePlayerPreferences, playerPreferenceKeys } from './player-preferences'

export const usePlayerStore = defineStore('player', {
  state: () => ({
    // 持久化字段
    playlist: [] as PlaylistItem[],
    currentIndex: -1,
    playMode: 'sequential' as PlayMode,
    shuffleState: createShuffleState(),
    ...createPlayerPreferences(),

    // 运行时状态
    isPlaying: false,
    currentMediaItems: [] as SongMediaItem[],
    availableQualities: new Set<AudioQuality>(),
    currentTime: 0,
    duration: 0,
    bufferedEnd: 0,
    isLoading: false,
    isFullscreen: false,
    isImmersive: false,
    immersiveControlsVisible: true,
    lyricData: '',
    lyricRequestRevision: 0,
    lyricTranslation: '',
    showPlaylist: false,
    consecutiveErrorCount: 0,
    isRecoveringFromError: false,
    sleepTimer: createSleepTimerState(),
    sleepTimerNow: Date.now(),
    playbackRequestId: 0,
    pendingHistoryRequestId: null as number | null,
  }),

  getters: {
    targetQuality: (state) => {
      const media = useMediaSourceStore()
      return media.qualities.some(q => q.level === state.qualityLevel) ? state.qualityLevel : media.defaultQualityLevel
    },
    spectrumActive: state => state.enableAudioContext && state.showSpectrum,
    effectiveCoverRotation: state => state.fullscreenCoverShape === 'vinyl' || state.fullscreenCoverRotation,
    effectiveCoverBorder: state => state.fullscreenCoverShape !== 'vinyl' && state.fullscreenCoverBorder,
    currentSong: (state) => {
      if (state.currentIndex >= 0 && state.currentIndex < state.playlist.length) {
        return state.playlist[state.currentIndex]
      }
      return null
    },
    hasNext: (state) => {
      if (state.playlist.length === 0)
        return false
      if (state.playMode === 'loop' || state.playMode === 'shuffle')
        return true
      return state.currentIndex < state.playlist.length - 1
    },
    hasPrev: (state) => {
      if (state.playlist.length === 0)
        return false
      if (state.playMode === 'shuffle')
        return getShufflePrevId(state.shuffleState) !== undefined
      if (state.playMode === 'loop')
        return true
      return state.currentIndex > 0
    },
    shuffleNextSong: state => state.playlist.find(song => song.songId === getShuffleNextId(state.shuffleState)) ?? null,
    shufflePrevSong: state => state.playlist.find(song => song.songId === getShufflePrevId(state.shuffleState)) ?? null,
  },

  actions: {
    playbackReady() {
      if (useMediaSourceStore().canPlay)
        return true
      toast.error(t('App.audio_unavailable'), { id: 'audio-unavailable' })
      return false
    },
    configurePlayback() {
      const media = useMediaSourceStore()
      if (media.canPlay) {
        if (this.qualityLevel === null && this.quality != null)
          this.qualityLevel = media.qualities.find(q => q.id === this.quality)?.level ?? null
        this.quality = undefined
        if (this.qualityLevel !== null && !media.qualities.some(q => q.level === this.qualityLevel))
          this.qualityLevel = null
      }
      else {
        this.playbackRequestId++
        getAudioPlayer().resetSource()
        this.currentMediaItems = []
        this.availableQualities.clear()
        this.isPlaying = false
        this.isLoading = false
        clearMediaSession()
      }
      this.setMediaSessionEnabled(this.enableMediaSession)
    },
    restorePlayerState() {
      this.syncShuffleState()
      normalizePlayerPreferences(this)
    },

    syncShuffleState() {
      this.shuffleState = normalizeShuffleState(this.shuffleState, this.playlist.map(song => song.songId), this.currentSong?.songId)
    },

    startSleepTimer(preferences?: SleepTimerPreferences) {
      this.sleepTimerPreferences = normalizeSleepTimerPreferences(preferences ?? this.sleepTimerPreferences)
      this.sleepTimerNow = Date.now()
      this.sleepTimer = createRunningSleepTimer(this.sleepTimerPreferences, this.sleepTimerNow)
    },

    cancelSleepTimer() {
      this.sleepTimer = createSleepTimerState()
    },

    completeSleepTimer() {
      this.cancelSleepTimer()
      // 使仍在获取音源的播放请求失效，防止到时后恢复自动播放。
      this.playbackRequestId++
      const player = getAudioPlayer()
      player.pause()
      if (this.isLoading)
        player.urls = []
      this.isPlaying = false
      this.isLoading = false
    },

    checkSleepTimer(): boolean {
      this.sleepTimerNow = Date.now()
      if (checkSleepTimer(this.sleepTimer, this.sleepTimerNow, this.isPlaying, !!this.currentSong)) {
        this.completeSleepTimer()
        return true
      }
      return false
    },

    beforeSongTransition(): boolean {
      if (this.checkSleepTimer())
        return true
      if (this.currentSong && consumeSleepTimerSong(this.sleepTimer)) {
        this.completeSleepTimer()
        return true
      }
      return false
    },

    async onSongEnded() {
      if (!this.beforeSongTransition())
        await this.playNext(false)
    },

    initPlayer() {
      const player = getAudioPlayer()
      player.setNormalization(this.normalizeVolume)
      player.setVolume(this.volume)
      player.setAudioContextEnabled(this.enableAudioContext)

      this.setMediaSessionEnabled(this.enableMediaSession)

      player.on('play', () => {
        this.isPlaying = true
        if (this.checkSleepTimer())
          return
        if (this.enableMediaSession)
          setMediaPlaybackState('playing')
      })
      player.on('playing', () => {
        if (this.pendingHistoryRequestId !== this.playbackRequestId || !this.currentSong || player.paused)
          return
        this.pendingHistoryRequestId = null
        usePlayHistoryStore().record(this.currentSong)
      })
      player.on('pause', () => {
        this.isPlaying = false
        if (this.enableMediaSession)
          setMediaPlaybackState('paused')
      })
      player.on('timeupdate', (time: number) => {
        this.currentTime = time
        if (this.enableMediaSession)
          setMediaPosition(this.duration, time)
      })
      player.on('durationchange', (dur: number) => {
        this.duration = dur
      })
      player.on('bufferupdate', (end: number) => {
        this.bufferedEnd = end
      })
      player.on('loading', (loading: boolean) => {
        this.isLoading = loading
      })
      player.on('canplay', () => {
        this.isLoading = false
      })
      player.on('ended', () => {
        this.onSongEnded()
      })
      player.on('error', () => {
        listening.finish('failed')
        return this.handlePlaybackError()
      })
    },

    handlePlaybackError() {
      const player = getAudioPlayer()
      if (this.checkSleepTimer())
        return
      if (this.sleepTimer.status === 'waiting') {
        this.completeSleepTimer()
        return
      }
      if (this.isRecoveringFromError) {
        this.consecutiveErrorCount++
        return
      }
      this.isRecoveringFromError = true
      this.consecutiveErrorCount++

      if (this.consecutiveErrorCount >= 2) {
        toast.error(t('player.audio_service_is_temporarily_unavailable_please_try_again_later'))
        this.isPlaying = false
        this.isLoading = false
        player.pause()
        player.urls = []
        this.isRecoveringFromError = false
        return
      }

      // 播放出错时尝试下一首
      if (this.playlist.length > 1) {
        toast.error(t('player.playback_failed_skipped_to_the_next_song'), { duration: 2000 })
        this.playNext(false).finally(() => {
          this.isRecoveringFromError = false
        })
      }
      else {
        toast.error(t('player.playback_failed'))
        this.isPlaying = false
        this.isLoading = false
        this.isRecoveringFromError = false
      }
    },

    async playSong(index: number, countTransition = true, historyIndex?: number, reload = false) {
      if (!this.playbackReady())
        return
      if (index < 0 || index >= this.playlist.length)
        return
      if (this.checkSleepTimer())
        return
      if (countTransition && (index !== this.currentIndex || this.sleepTimer.status === 'waiting') && this.beforeSongTransition())
        return

      this.syncShuffleState()
      const song = this.playlist[index]
      listening.begin(song, reload)
      if (historyIndex !== undefined) {
        this.shuffleState.cursor = historyIndex
      }
      else if (this.shuffleState.history[this.shuffleState.cursor] !== song.songId) {
        recordShuffleSong(this.shuffleState, song.songId)
      }
      const requestId = ++this.playbackRequestId
      const player = getAudioPlayer()
      player.resetSource()
      this.currentIndex = index

      // 立即重置播放状态，不等待加载完成
      this.isPlaying = false
      this.currentTime = 0
      this.duration = 0
      this.bufferedEnd = 0
      this.currentMediaItems = []
      this.availableQualities = new Set()
      this.isLoading = true
      this.lyricData = ''
      this.lyricTranslation = ''
      this.fetchLyric()

      const mediaSource = useMediaSourceStore()
      const preferredSource = mediaSource.effectiveSource

      try {
        const data = await queryClient.fetchQuery({
          queryKey: ['songMedia', song.songId, preferredSource ?? 'default'],
          queryFn: () => getSongMediaApi(song.songId),
          staleTime: 1000 * 60 * 5,
        })
        if (requestId !== this.playbackRequestId || this.checkSleepTimer())
          return
        player.setSongLoudness(data.loudness)
        this.currentMediaItems = parseSongMediaResponse(data, mediaSource.playableById)
        listening.media(this.currentMediaItems)
        this.availableQualities = new Set(this.currentMediaItems.map(i => i.level))
      }
      catch (error) {
        if (requestId !== this.playbackRequestId)
          return
        this.currentMediaItems = []
        this.availableQualities = new Set()
        this.isPlaying = false
        this.isLoading = false
        listening.finish('failed')
        toast.error(t('player.failed_to_load_song', { p0: error instanceof Error ? error.message : t('App.unknown_error') }))
        return
      }

      const target = this.targetQuality
      const urls = target === null ? [] : selectMediaUrlsWithSource(this.currentMediaItems, target, preferredSource)
      if (urls.length === 0) {
        listening.finish('failed')
        this.isPlaying = false
        this.isLoading = false
        toast.error(t('player.no_audio_available_for_this_song'))
        return
      }

      await player.loadSong(urls)
      if (requestId !== this.playbackRequestId || this.checkSleepTimer())
        return
      // 同曲重载只接续尚未开播的请求。暂停、缓冲或重试后的 playing 不重复记录。
      if (!reload || this.pendingHistoryRequestId !== null)
        this.pendingHistoryRequestId = requestId
      try {
        await player.play()
      }
      catch (error) {
        if (requestId === this.playbackRequestId && !player.retrying)
          listening.finish('failed')
        throw error
      }
      if (requestId === this.playbackRequestId && this.enableMediaSession)
        updateMediaSession(song)
    },

    async togglePlay() {
      if (!this.playbackReady())
        return
      if (this.checkSleepTimer())
        return
      if (this.isLoading) {
        return
      }
      // 用户手动操作，重置连续错误计数
      this.consecutiveErrorCount = 0
      const player = getAudioPlayer()
      if (this.isPlaying) {
        player.pause()
      }
      else if (this.currentSong) {
        if (player.urls.length === 0 || player.ended) {
          await this.playSong(this.currentIndex)
        }
        else {
          await player.play()
        }
      }
      else if (this.playlist.length > 0) {
        await this.playSong(0)
      }
    },

    async playNext(countTransition = true) {
      await this.playAdjacent(1, countTransition)
    },

    async playPrev() {
      await this.playAdjacent(-1, true)
    },

    async playAdjacent(direction: -1 | 1, countTransition: boolean) {
      if (!this.playbackReady())
        return
      if (!this.playlist.length)
        return
      if (this.playMode === 'shuffle')
        this.syncShuffleState()
      const target = adjacentSong(this, direction)
      if (!target) {
        if (this.playMode === 'sequential')
          toast.info(direction === 1 ? t('player.this_is_the_last_song') : t('player.this_is_the_first_song'))
        return
      }
      if (countTransition && this.beforeSongTransition())
        return
      const { index, historyIndex } = target
      // 单曲随机队列进入新一轮，重载同曲则不推进历史。
      if (this.playMode === 'shuffle' && historyIndex === undefined && index === this.currentIndex)
        recordShuffleSong(this.shuffleState, this.playlist[index].songId)
      await this.playSong(index, false, historyIndex)
    },

    async replacePlaylist(items: PlaylistItem[], startIndex?: number, source = playbackSource()) {
      if (!this.playbackReady())
        return
      if (!items.length) {
        this.clearPlaylist()
        return
      }
      if (this.beforeSongTransition())
        return
      this.playbackRequestId++
      const avoidFirst = this.playMode === 'shuffle' && startIndex === undefined ? this.currentSong?.songId : undefined
      this.shuffleState = createShuffleState(items.map(song => song.songId), undefined, avoidFirst)
      this.playlist = items.map(item => ({ ...item, playbackSource: item.playbackSource ?? source }))
      this.currentIndex = -1
      // 用户手动操作，重置连续错误计数
      this.consecutiveErrorCount = 0
      const index = startIndex ?? (this.playMode === 'shuffle'
        ? items.findIndex(song => song.songId === getShuffleNextId(this.shuffleState))
        : 0)
      await this.playSong(index, false)
    },

    addToPlaylist(item: PlaylistItem): { index: number, isNew: boolean } {
      // 防止重复添加相同歌曲
      const existingIndex = this.playlist.findIndex(i => i.songId === item.songId)
      if (existingIndex === -1) {
        this.syncShuffleState()
        this.playlist.push({ ...item, playbackSource: item.playbackSource ?? playbackSource() })
        this.syncShuffleState()
        return { index: this.playlist.length - 1, isNew: true }
      }
      return { index: existingIndex, isNew: false }
    },

    insertNext(item: PlaylistItem) {
      const target = nextInsertion(this, item.songId)
      if (!target)
        return null
      this.syncShuffleState()
      if (target.existing !== -1)
        this.playlist.splice(target.existing, 1)
      this.currentIndex = target.current
      this.playlist.splice(target.index, 0, { ...item, playbackSource: item.playbackSource ?? playbackSource() })
      return target.index
    },

    queueNext(item: PlaylistItem) {
      if (this.insertNext(item) === null)
        return false
      this.syncShuffleState()
      if (this.playMode === 'shuffle')
        queueShuffleNext(this.shuffleState, item.songId)
      return true
    },

    async playFromHistory(song: PlaylistItem) {
      // 随机模式的展示顺序和队列索引不同。只在歌曲缺失时插入，保留已有歌曲的位置。
      const index = this.playlist.findIndex(item => item.songId === song.songId)
      try {
        if (index >= 0)
          await this.playSong(index)
        else
          await this.insertNextAndPlay(song, 'other')
      }
      catch (error) {
        // 切歌会中止旧请求，音源错误由播放器的 error 事件处理。
        if (error instanceof DOMException && error.name === 'AbortError')
          return
        const player = getAudioPlayer()
        if (this.currentSong?.songId === song.songId && !player.retrying && !player.getPlaybackInfo().failed)
          toast.error(t('player.playback_failed'))
      }
    },

    async insertNextAndPlay(item: PlaylistItem, source = playbackSource()) {
      if (!this.playbackReady())
        return
      const entry = { ...item, playbackSource: item.playbackSource ?? source }
      if (this.currentSong?.songId === item.songId) {
        this.playlist[this.currentIndex] = entry
        await this.playSong(this.currentIndex)
        return
      }
      if (this.beforeSongTransition())
        return

      const nextIndex = this.insertNext(entry)
      if (nextIndex === null)
        return
      this.consecutiveErrorCount = 0
      await this.playSong(nextIndex, false)
    },

    setSongListPlayBehavior(behavior: SongListPlayBehavior) {
      this.songListPlayBehavior = behavior
    },

    removeFromPlaylist(index: number) {
      if (index < 0 || index >= this.playlist.length)
        return

      this.syncShuffleState()
      const wasPlaying = index === this.currentIndex
      const currentId = this.currentSong?.songId
      const stopPlayback = wasPlaying && this.beforeSongTransition()
      this.playlist.splice(index, 1)
      this.shuffleState = normalizeShuffleState(this.shuffleState, this.playlist.map(song => song.songId), wasPlaying ? undefined : currentId)

      if (this.playlist.length === 0) {
        this.clearPlaylist()
        return
      }

      if (wasPlaying) {
        // 被删除的是当前歌曲，随机模式沿用剩余顺序或前进历史。
        this.playbackRequestId++
        this.currentIndex = -1
        const newIndex = this.playMode === 'shuffle'
          ? this.playlist.findIndex(song => song.songId === getShuffleNextId(this.shuffleState))
          : Math.min(index, this.playlist.length - 1)
        if (stopPlayback) {
          this.currentIndex = newIndex
          getAudioPlayer().urls = []
          this.syncShuffleState()
        }
        else if (this.playMode === 'shuffle') {
          void this.playNext(false)
        }
        else {
          void this.playSong(newIndex, false)
        }
      }
      else if (index < this.currentIndex) {
        this.currentIndex--
      }
    },

    clearPlaylist() {
      listening.finish()
      this.setFullscreen(false)
      if (this.sleepTimer.status === 'waiting')
        this.completeSleepTimer()
      this.playbackRequestId++
      this.playlist = []
      this.shuffleState = createShuffleState()
      this.currentIndex = -1
      this.isPlaying = false
      this.currentTime = 0
      this.duration = 0
      this.bufferedEnd = 0
      this.lyricData = ''
      this.lyricTranslation = ''
      getAudioPlayer().pause()
      clearMediaSession()
    },

    reorderPlaylist(oldIndex: number, newIndex: number) {
      if (oldIndex === newIndex || oldIndex < 0 || oldIndex >= this.playlist.length || newIndex < 0 || newIndex >= this.playlist.length)
        return
      const [item] = this.playlist.splice(oldIndex, 1)
      this.playlist.splice(newIndex, 0, item)
      this.currentIndex = indexAfterMove(this.currentIndex, oldIndex, newIndex)
    },

    setVolume(v: number) {
      this.volume = Math.max(0, Math.min(1, v))
      getAudioPlayer().setVolume(this.volume)
    },

    seek(time: number) {
      getAudioPlayer().seek(time)
      this.currentTime = time
    },

    async switchQuality(q: AudioQuality) {
      const media = useMediaSourceStore()
      if (!media.canPlay || !media.qualityOptions.some(o => o.value === q && media.playableById.has(o.id)) || q === this.qualityLevel)
        return
      this.qualityLevel = q

      const label = media.qualityName(q)
      if (label)
        toast.success(t('player.switched_to_audio_quality', { p0: label }))

      if (!this.currentSong || this.currentMediaItems.length === 0)
        return

      const savedTime = this.currentTime
      const wasPlaying = this.isPlaying
      const requestId = this.playbackRequestId

      const urls = selectMediaUrlsWithSource(this.currentMediaItems, q, media.effectiveSource)
      if (urls.length === 0)
        return

      const player = getAudioPlayer()
      await player.loadSong(urls)
      if (requestId !== this.playbackRequestId || q !== this.qualityLevel)
        return

      const onCanPlay = async () => {
        player.off('canplay', onCanPlay)
        if (requestId !== this.playbackRequestId || q !== this.qualityLevel)
          return
        player.seek(savedTime)
        if (wasPlaying && !this.checkSleepTimer()) {
          await player.play()
        }
      }
      player.on('canplay', onCanPlay)
    },

    async reloadCurrentSong() {
      if (!this.playbackReady())
        return
      if (!this.currentSong)
        return
      const wasPlaying = this.isPlaying
      await this.playSong(this.currentIndex, false, undefined, true)
      if (!wasPlaying) {
        getAudioPlayer().pause()
      }
    },

    togglePlayMode() {
      this.syncShuffleState()
      const modes: PlayMode[] = ['sequential', 'loop', 'single', 'shuffle']
      const currentIdx = modes.indexOf(this.playMode)
      this.playMode = modes[(currentIdx + 1) % modes.length]
    },

    toggleSpectrum() {
      this.showSpectrum = !this.showSpectrum
    },

    toggleTranslation() {
      this.showTranslation = !this.showTranslation
    },

    toggleFullscreenLyrics() {
      this.showFullscreenLyrics = !this.showFullscreenLyrics
    },

    setLyricsOffset(offset: number) {
      if (Number.isFinite(offset))
        this.lyricsOffset = Number(offset.toFixed(3))
    },

    resetLyricsFont() {
      const { lyricsFontSize, lyricsFontWeight } = defaultLyricsDisplay
      this.$patch({ lyricsFontSize, lyricsFontWeight })
    },

    setLyricsSource(source: LyricsSource) {
      this.lyricsSource = source
      this.fetchLyric()
    },

    setMobileFullscreenLayout(layout: MobileFullscreenLayout) {
      this.mobileFullscreenLayout = layout
    },

    setFullscreenCoverShape(shape: FullscreenCoverShape) {
      this.fullscreenCoverShape = shape
    },

    setImmersiveModeEnabled(enabled: boolean) {
      this.immersiveModeEnabled = enabled
      if (this.isFullscreen)
        this.setImmersive(enabled)
    },

    setMediaSessionEnabled(enabled: boolean) {
      this.enableMediaSession = enabled
      configureMediaSession(enabled && useMediaSourceStore().canPlay ? this : null)
    },

    setNormalization(enabled: boolean) {
      this.normalizeVolume = enabled
      getAudioPlayer().setNormalization(enabled)
    },

    setAudioContextEnabled(enabled: boolean) {
      this.enableAudioContext = enabled
      getAudioPlayer().setAudioContextEnabled(enabled)
    },

    setFullscreen(value: boolean) {
      this.isFullscreen = value
      this.setImmersive(value && this.immersiveModeEnabled)
    },

    setImmersive(value: boolean) {
      this.isImmersive = value
      if (value) {
        this.immersiveControlsVisible = true
      }
    },

    setImmersiveControlsVisible(value: boolean) {
      this.immersiveControlsVisible = value
    },

    fetchLyric() {
      const revision = ++this.lyricRequestRevision
      const song = this.currentSong
      const provider = song ? selectLyricProvider(song.platforms, this.lyricsSource) : null
      if (!song || !provider) {
        this.lyricData = ''
        this.lyricTranslation = ''
        return
      }

      getLyricsApi(provider, song.songId)
        .then((data) => {
          // 确认仍然是同一首歌
          if (this.lyricRequestRevision === revision && this.currentSong?.songId === song.songId) {
            this.lyricData = data.content
            this.lyricTranslation = data.translation ?? ''
          }
        })
        .catch(() => {
          if (this.lyricRequestRevision !== revision || this.currentSong?.songId !== song.songId)
            return
          this.lyricData = ''
          this.lyricTranslation = ''
        })
    },
  },

  persist: {
    afterHydrate: ({ store }) => store.restorePlayerState(),
    pick: [
      'playlist',
      'currentIndex',
      'playMode',
      'shuffleState',
      ...playerPreferenceKeys,
    ],
  },
})
