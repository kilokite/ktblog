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
    暂无歌曲，点击右上角「添加」创建
  </div>

  <draggable
    :model-value="tracks"
    :item-key="getStableKey"
    handle=".drag-handle"
    class="mt-1"
    @update:model-value="emitTracks"
  >
    <template #item="{ element, index }">
      <div class="d-flex align-center flex-wrap flex-sm-nowrap ga-2 py-1">
        <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">
          mdi-drag-vertical
        </v-icon>
        <v-avatar rounded="sm" size="28" color="surface-light" class="flex-shrink-0">
          <v-img v-if="resolveAssetUrl(element.coverUrl)" :src="resolveAssetUrl(element.coverUrl)!" />
          <v-icon v-else size="small" class="text-medium-emphasis">mdi-music-note</v-icon>
        </v-avatar>
        <v-text-field
          :model-value="element.title"
          label="歌曲名"
          density="compact"
          hide-details
          style="max-width: 180px"
          @update:model-value="updateField(index, 'title', $event)"
        />
        <v-text-field
          :model-value="element.audioUrl"
          label="音乐文件地址"
          density="compact"
          hide-details
          class="flex-grow-1"
          @update:model-value="updateField(index, 'audioUrl', $event)"
        />
        <IconImageField
          :model-value="element.coverUrl"
          label="封面地址（可选）"
          density="compact"
          hide-details
          class="flex-grow-1"
          @update:model-value="updateField(index, 'coverUrl', $event)"
        />
        <v-tooltip text="删除" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-btn v-bind="tooltipProps" icon variant="text" size="small" @click="remove(index)">
              <v-icon size="small">mdi-delete-outline</v-icon>
            </v-btn>
          </template>
        </v-tooltip>
      </div>
    </template>
  </draggable>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import { getStableKey } from '../../lib/format'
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

function updateField<K extends keyof MusicTrack>(index: number, key: K, value: MusicTrack[K]) {
  const item = props.tracks[index]
  if (!item) return
  item[key] = value
  emitTracks([...props.tracks])
}

function add() {
  emitTracks([...props.tracks, { title: '', audioUrl: '', coverUrl: '' }])
}

function remove(index: number) {
  emitTracks(props.tracks.filter((_, i) => i !== index))
}
</script>
