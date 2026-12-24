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

  <div v-if="!badges.length" class="text-center text-caption text-medium-emphasis py-6">
    暂无{{ title }}，点击右上角「添加」创建
  </div>

  <draggable
    :model-value="badges"
    :item-key="getStableKey"
    handle=".drag-handle"
    class="mt-1"
    @update:model-value="emitBadges"
  >
    <template #item="{ element, index }">
      <div class="d-flex align-center flex-wrap flex-sm-nowrap ga-2 py-1">
        <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">
          mdi-drag-vertical
        </v-icon>
        <v-avatar rounded="sm" size="28" color="surface-light" class="flex-shrink-0">
          <v-img v-if="resolveAssetUrl(element.imageUrl)" :src="resolveAssetUrl(element.imageUrl)!" />
          <v-icon v-else size="small" class="text-medium-emphasis">mdi-image-outline</v-icon>
        </v-avatar>
        <IconImageField
          :model-value="element.imageUrl"
          label="图片 URL"
          density="compact"
          hide-details
          class="flex-grow-1"
          @update:model-value="updateField(index, 'imageUrl', $event)"
        />
        <v-text-field
          :model-value="element.href"
          label="跳转链接（可选）"
          density="compact"
          hide-details
          class="flex-grow-1"
          @update:model-value="updateField(index, 'href', $event)"
        />
        <v-text-field
          :model-value="element.title"
          label="提示文字（可选）"
          density="compact"
          hide-details
          style="max-width: 160px"
          @update:model-value="updateField(index, 'title', $event)"
        />
        <v-tooltip text="切换圆角剪裁" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              icon
              variant="text"
              size="small"
              :color="element.rounded ? 'primary' : undefined"
              @click="updateField(index, 'rounded', !element.rounded)"
            >
              <v-icon size="small">
                {{ element.rounded ? 'mdi-rounded-corner' : 'mdi-square-outline' }}
              </v-icon>
            </v-btn>
          </template>
        </v-tooltip>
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

interface ProfileBadge {
  imageUrl: string
  href: string
  title: string
  rounded: boolean
}

const props = defineProps<{
  badges: ProfileBadge[]
  title: string
  subtitle?: string
}>()

const emit = defineEmits<{ (e: 'update:badges', value: ProfileBadge[]): void }>()

function emitBadges(value: ProfileBadge[]) {
  emit('update:badges', value)
}

function updateField<K extends keyof ProfileBadge>(index: number, key: K, value: ProfileBadge[K]) {
  const item = props.badges[index]
  if (!item) return
  item[key] = value
  emitBadges([...props.badges])
}

function add() {
  emitBadges([...props.badges, { imageUrl: '', href: '', title: '', rounded: true }])
}

function remove(index: number) {
  emitBadges(props.badges.filter((_, i) => i !== index))
}
</script>
