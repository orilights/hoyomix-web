<script setup lang="ts">
import type { PlaylistItem, SongQueueAddBehavior } from '@/types/player'
import { toast } from 'vue-sonner'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/player'

const player = usePlayerStore()
const visible = ref(false)
const rememberChoice = ref(false)
const pendingSong = shallowRef<PlaylistItem>()

function add(song: PlaylistItem) {
  if (player.songQueueAddBehavior === 'ask') {
    pendingSong.value = song
    rememberChoice.value = false
    visible.value = true
    return
  }
  run(player.songQueueAddBehavior, song)
}

function choose(behavior: Exclude<SongQueueAddBehavior, 'ask'>) {
  const song = pendingSong.value
  if (!song)
    return
  if (rememberChoice.value)
    player.songQueueAddBehavior = behavior
  visible.value = false
  run(behavior, song)
}

function run(behavior: Exclude<SongQueueAddBehavior, 'ask'>, song: PlaylistItem) {
  if (behavior === 'insert-next') {
    toast.success(player.queueNext(song) ? t('SongQueueAddDialog.queued_next') : t('SongList.song_is_already_in_the_queue'))
  }
  else {
    const { isNew } = player.addToPlaylist(song)
    toast.success(isNew ? t('SongList.added_to_queue') : t('SongList.song_is_already_in_the_queue'))
  }
}

watch(visible, (open) => {
  if (!open)
    pendingSong.value = undefined
})

defineExpose({ add })
</script>

<template>
  <AppDialog v-model="visible" :close-on-click-overlay="false" :title="t('SongList.add_to_queue')" size="md">
    <div class="p-5 space-y-3">
      <button
        type="button"
        class="w-full text-left p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-blue-400 hover:bg-blue-50 hover:dark:bg-blue-500/15 transition-colors cursor-pointer"
        @click="choose('insert-next')"
      >
        <span class="block font-medium">{{ t('SongQueueAddDialog.play_next') }}</span>
      </button>
      <button
        type="button"
        class="w-full text-left p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-blue-400 hover:bg-blue-50 hover:dark:bg-blue-500/15 transition-colors cursor-pointer"
        @click="choose('append')"
      >
        <span class="block font-medium">{{ t('SongQueueAddDialog.append_to_queue') }}</span>
      </button>
      <label class="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
        <input v-model="rememberChoice" type="checkbox" class="accent-blue-500">{{ t('SongListPlaybackDialog.remember_my_choice') }}
      </label>
    </div>
  </AppDialog>
</template>
