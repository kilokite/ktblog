<template>
  <v-text-field
    :model-value="modelValue"
    clearable
    v-bind="$attrs"
    @update:model-value="emit('update:modelValue', $event ?? '')"
  >
    <template v-if="previewUrl" #prepend-inner>
      <img class="field-preview" :src="previewUrl" alt="" />
    </template>
    <template #append-inner>
      <v-btn
        icon="mdi-emoticon-outline"
        size="x-small"
        variant="text"
        title="选择图标"
        @mousedown.stop.prevent
        @click.stop="showIconSelector = true"
      />
      <v-btn
        icon="mdi-image-outline"
        size="x-small"
        variant="text"
        title="选择图片"
        @mousedown.stop.prevent
        @click.stop="showImageSelector = true"
      />
    </template>
  </v-text-field>

  <IconSelector v-model="showIconSelector" @select="onIconSelect" />
  <ImageSelector v-model="showImageSelector" @select="onImageSelect" />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { serverOrigin } from '../../server'
import IconSelector from '../selector/IconSelector.vue'
import ImageSelector, { type ImageItem } from '../selector/ImageSelector.vue'

// 多根组件无法自动透传属性，需手动把 $attrs 绑到内部输入框
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  /** 图标路径（/icon-packs/…）或图片 URL */
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const showIconSelector = ref(false)
const showImageSelector = ref(false)

/** 当前值的预览地址：站内相对路径补上服务端 origin，完整 URL 原样使用 */
const previewUrl = computed(() => {
  const value = props.modelValue?.trim()
  if (!value) return null
  if (value.startsWith('/')) return `${serverOrigin}${value}`
  if (/^https?:\/\//.test(value)) return value
  return null
})

function onIconSelect(icon: { url: string }) {
  emit('update:modelValue', icon.url)
}

function onImageSelect(image: ImageItem) {
  emit('update:modelValue', image.url)
}
</script>

<style scoped>
.field-preview {
  width: 24px;
  height: 24px;
  object-fit: contain;
  border-radius: 4px;
  margin-right: 4px;
}
</style>
