<template>
  <v-text-field
    :model-value="modelValue"
    clearable
    v-bind="$attrs"
    @update:model-value="emit('update:modelValue', $event ?? '')"
  >
    <template v-if="previewUrl" #prepend-inner>
      <img
        v-if="!imgError"
        class="field-preview"
        :src="previewUrl"
        alt=""
        @error="imgError = true"
      />
      <v-icon v-else size="18" class="text-medium-emphasis mr-1">mdi-image-broken-variant</v-icon>
    </template>
    <template #append-inner>
      <v-tooltip text="从图标包选择" location="top">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            icon="mdi-emoticon-outline"
            size="x-small"
            variant="text"
            @mousedown.stop.prevent
            @click.stop="showIconSelector = true"
          />
        </template>
      </v-tooltip>
      <v-tooltip text="从图床选择或上传" location="top">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            icon="mdi-image-outline"
            size="x-small"
            variant="text"
            @mousedown.stop.prevent
            @click.stop="showImageSelector = true"
          />
        </template>
      </v-tooltip>
    </template>
  </v-text-field>

  <IconSelector v-model="showIconSelector" @select="onIconSelect" />
  <ImageSelector v-model="showImageSelector" @select="onImageSelect" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { resolveAssetUrl } from '../../server'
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
const imgError = ref(false)

/** 当前值的预览地址 */
const previewUrl = computed(() => resolveAssetUrl(props.modelValue))

watch(previewUrl, () => {
  imgError.value = false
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
