<template>
  <v-text-field
    :model-value="localValue"
    :label="label"
    :hint="hint"
    :persistent-hint="Boolean(hint)"
    :density="density"
    :hide-details="hideDetails"
    placeholder="#000000"
    @update:model-value="onInput"
  >
    <template #prepend-inner>
      <v-menu
        :model-value="menu"
        :close-on-content-click="false"
        location="bottom start"
        @update:model-value="onMenuUpdate"
      >
        <template #activator="{ props: activatorProps }">
          <button
            type="button"
            class="color-swatch"
            :class="{ 'color-swatch--empty': !localValue }"
            :style="localValue ? { background: localValue } : undefined"
            v-bind="activatorProps"
          />
        </template>
        <v-color-picker
          :model-value="localValue || '#ffffff'"
          mode="hex"
          show-swatches
          @update:model-value="onInput"
        />
      </v-menu>
    </template>
    <template v-if="resettable && localValue" #append-inner>
      <v-tooltip text="恢复默认" location="top">
        <template #activator="{ props: tooltipProps }">
          <v-icon
            v-bind="tooltipProps"
            size="small"
            style="cursor: pointer"
            @click.stop="onInput('')"
          >
            mdi-restore
          </v-icon>
        </template>
      </v-tooltip>
    </template>
  </v-text-field>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'

const props = withDefaults(
  defineProps<{
    /** 颜色值（hex），空字符串表示使用默认颜色 */
    modelValue: string
    label?: string
    hint?: string
    /** 为 true 时在有值状态下显示“恢复默认”按钮，点击后清空颜色 */
    resettable?: boolean
    density?: 'default' | 'comfortable' | 'compact'
    hideDetails?: boolean
    /** 向外同步的防抖毫秒数；0 表示立即同步。色块与选择器仍即时更新 */
    debounceMs?: number
  }>(),
  { debounceMs: 0 },
)

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const menu = ref(false)
/** 本地展示值，拖动选色时立即更新，避免父级跟着每帧重渲染 */
const localValue = ref(props.modelValue)
let debounceTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.modelValue,
  (value) => {
    if (value !== localValue.value) localValue.value = value
  },
)

/** 立即把本地颜色同步给父组件 */
function flush() {
  clearTimeout(debounceTimer)
  debounceTimer = undefined
  if (localValue.value !== props.modelValue) {
    emit('update:modelValue', localValue.value)
  }
}

/**
 * 更新本地颜色，并按 debounceMs 同步到父组件。
 * @param value 新的颜色值
 */
function onInput(value: string) {
  localValue.value = value
  if (!props.debounceMs) {
    emit('update:modelValue', value)
    return
  }
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    debounceTimer = undefined
    emit('update:modelValue', value)
  }, props.debounceMs)
}

/** 菜单关闭时冲刷待同步的颜色，避免选中时拿到旧值 */
function onMenuUpdate(open: boolean) {
  menu.value = open
  if (!open) flush()
}

onUnmounted(flush)

defineExpose({ flush })
</script>

<style scoped>
.color-swatch {
  width: 22px;
  height: 22px;
  margin-right: 4px;
  border-radius: 6px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.28);
  cursor: pointer;
  flex-shrink: 0;
}

/* 未设置颜色时显示棋盘格，表示“默认/透明” */
.color-swatch--empty {
  background:
    linear-gradient(45deg, rgba(var(--v-theme-on-surface), 0.16) 25%, transparent 25%, transparent 75%, rgba(var(--v-theme-on-surface), 0.16) 75%),
    linear-gradient(45deg, rgba(var(--v-theme-on-surface), 0.16) 25%, transparent 25%, transparent 75%, rgba(var(--v-theme-on-surface), 0.16) 75%);
  background-size: 8px 8px;
  background-position: 0 0, 4px 4px;
}
</style>
