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
    暂无{{ title }}，点击右上角“添加”创建
  </div>

  <draggable :model-value="badges" item-key="_idx" handle=".drag-handle" class="mt-1" @update:model-value="emitBadges">
    <template #item="{ index }">
      <div class="d-flex align-center ga-2 py-1">
        <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
        <v-avatar rounded="sm" size="28" color="surface-light" class="flex-shrink-0">
          <v-img v-if="resolveAssetUrl(badges[index]!.imageUrl)" :src="resolveAssetUrl(badges[index]!.imageUrl)!" />
          <v-icon v-else size="small" class="text-medium-emphasis">mdi-image-outline</v-icon>
        </v-avatar>
        <IconImageField v-model="badges[index]!.imageUrl" label="图片 URL" density="compact" hide-details />
        <v-text-field v-model="badges[index]!.href" label="跳转链接（可选）" density="compact" hide-details />
        <v-text-field v-model="badges[index]!.title" label="提示文字（可选）" density="compact" hide-details style="max-width: 160px" />
        <v-tooltip text="圆角剪裁" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              icon
              variant="text"
              size="small"
              :color="badges[index]!.rounded ? 'primary' : undefined"
              @click="badges[index]!.rounded = !badges[index]!.rounded"
            >
              <v-icon size="small">
                {{ badges[index]!.rounded ? 'mdi-rounded-corner' : 'mdi-square-outline' }}
              </v-icon>
            </v-btn>
          </template>
        </v-tooltip>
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

function add() {
  emitBadges([...props.badges, { imageUrl: '', href: '', title: '', rounded: true }])
}

function remove(index: number) {
  emitBadges(props.badges.filter((_, i) => i !== index))
}
</script>
