<template>
  <v-text-field
    :model-value="modelValue"
    :label="label"
    :hint="hint"
    :persistent-hint="Boolean(hint)"
    :density="density"
    :hide-details="hideDetails"
    placeholder="#000000"
    @update:model-value="onInput"
  >
    <template #prepend-inner>
      <v-menu v-model="menu" :close-on-content-click="false" location="bottom start">
        <template #activator="{ props: activatorProps }">
          <button
            type="button"
            class="color-swatch"
            :class="{ 'color-swatch--empty': !modelValue }"
            :style="modelValue ? { background: modelValue } : undefined"
            v-bind="activatorProps"
          />
        </template>
        <v-color-picker
          :model-value="modelValue || '#ffffff'"
          mode="hex"
          show-swatches
          @update:model-value="onInput"
        />
      </v-menu>
    </template>
    <template v-if="resettable && modelValue" #append-inner>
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
import { ref } from 'vue'

defineProps<{
  /** 颜色值（hex），空字符串表示使用默认颜色 */
  modelValue: string
  label?: string
  hint?: string
  /** 为 true 时在有值状态下显示“恢复默认”按钮，点击后清空颜色 */
  resettable?: boolean
  density?: 'default' | 'comfortable' | 'compact'
  hideDetails?: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const menu = ref(false)

function onInput(value: string) {
  emit('update:modelValue', value)
}
</script>

<style scoped>
.color-swatch {
  width: 22px;
  height: 22px;
  margin-right: 4px;
  border-radius: 6px;
  border: 1px solid rgba(0, 0, 0, 0.25);
  cursor: pointer;
  flex-shrink: 0;
}

/* 未设置颜色时显示棋盘格，表示“默认/透明” */
.color-swatch--empty {
  background:
    linear-gradient(45deg, rgba(0, 0, 0, 0.12) 25%, transparent 25%, transparent 75%, rgba(0, 0, 0, 0.12) 75%),
    linear-gradient(45deg, rgba(0, 0, 0, 0.12) 25%, transparent 25%, transparent 75%, rgba(0, 0, 0, 0.12) 75%);
  background-size: 8px 8px;
  background-position: 0 0, 4px 4px;
}
</style>
