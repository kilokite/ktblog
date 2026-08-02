<template>
  <div class="d-flex align-center justify-space-between">
    <div>
      <div class="text-subtitle-2">{{ title }}</div>
      <div v-if="subtitle" class="text-caption text-medium-emphasis">{{ subtitle }}</div>
    </div>
    <v-btn variant="text" color="primary" size="small" @click="add">
      <v-icon start>mdi-plus</v-icon>
      添加
    </v-btn>
  </div>

  <div v-if="!tracks.length" class="text-center text-caption text-medium-emphasis py-6">
    暂无歌曲，点击右上角“添加”创建
  </div>

  <draggable :model-value="tracks" item-key="_idx" handle=".drag-handle" class="mt-1" @update:model-value="emitTracks">
    <template #item="{ index }">
      <div class="d-flex align-center ga-2 py-1">
        <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
        <v-avatar rounded="sm" size="28" color="surface-light" class="flex-shrink-0">
          <v-img v-if="resolveAssetUrl(tracks[index]!.coverUrl)" :src="resolveAssetUrl(tracks[index]!.coverUrl)!" />
          <v-icon v-else size="small" class="text-medium-emphasis">mdi-music-note</v-icon>
        </v-avatar>
        <v-text-field v-model="tracks[index]!.title" label="歌曲名" density="compact" hide-details style="max-width: 180px" />
        <v-text-field v-model="tracks[index]!.audioUrl" label="音乐文件地址" density="compact" hide-details />
        <IconImageField v-model="tracks[index]!.coverUrl" label="封面地址（可选）" density="compact" hide-details />
        <v-btn icon variant="text" size="small" @click="remove(index)">
          <v-icon size="small">mdi-delete-outline</v-icon>
        </v-btn>
      </div>
    </template>
  </draggable>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import { resolveAssetUrl } from '../../server'
import IconImageField from './IconImageField.vue'

interface MusicTrack {
  title: string
  audioUrl: string
  coverUrl: string
}

const props = defineProps<{
  tracks: MusicTrack[]
  title: string
  subtitle?: string
}>()

const emit = defineEmits<{ (e: 'update:tracks', value: MusicTrack[]): void }>()

function emitTracks(value: MusicTrack[]) {
  emit('update:tracks', value)
}

function add() {
  emitTracks([...props.tracks, { title: '', audioUrl: '', coverUrl: '' }])
}

function remove(index: number) {
  emitTracks(props.tracks.filter((_, i) => i !== index))
}
</script>
