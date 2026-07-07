<template>
  <v-dialog :model-value="modelValue" max-width="720" @update:model-value="emit('update:modelValue', $event)">
    <v-card title="选择图标">
      <v-card-text>
        <template v-if="!installedPacks.length && !loading">
          <div class="text-center text-medium-emphasis py-6">暂无已安装的图标包</div>
        </template>

        <template v-else>
          <v-tabs v-model="activePack" density="compact" class="mb-3">
            <v-tab v-for="pack in installedPacks" :key="pack" :value="pack">{{ pack }}</v-tab>
          </v-tabs>

          <v-text-field
            v-model="search"
            placeholder="搜索图标文件名…"
            prepend-inner-icon="mdi-magnify"
            density="compact"
            hide-details
            clearable
          />

          <v-divider class="my-3" />

          <v-progress-linear v-if="loading" indeterminate />

          <div v-else class="icon-grid">
            <button
              v-for="file in filteredIcons"
              :key="file"
              type="button"
              class="icon-grid__item"
              :class="{ 'icon-grid__item--active': isSelected(activePack, file) }"
              :title="file"
              @click="select(activePack, file)"
            >
              <img :src="iconUrl(activePack, file)" :alt="file" loading="lazy" />
              <span class="icon-grid__label">{{ file }}</span>
            </button>
            <div v-if="!filteredIcons.length" class="text-center text-medium-emphasis py-6 icon-grid__empty">
              暂无匹配图标
            </div>
          </div>
        </template>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn @click="emit('update:modelValue', false)">取消</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { api } from '../../server'

export type IconSelection = {
  pack: string
  file: string
  url: string
}

const props = defineProps<{
  modelValue: boolean
  /** 打开时默认选中的包名 */
  initialPack?: string
  /** 当前已选中的图标，用于高亮 */
  selected?: IconSelection | null
  /** 选中后是否关闭弹窗，预览模式下设为 false */
  closeOnSelect?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  select: [icon: IconSelection]
}>()

const assetBase = import.meta.env.DEV ? 'http://localhost:3000' : ''

const installedPacks = ref<string[]>([])
const activePack = ref('')
const icons = ref<string[]>([])
const search = ref('')
const loading = ref(false)

const filteredIcons = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return icons.value
  return icons.value.filter((file) => file.toLowerCase().includes(q))
})

function iconUrl(pack: string, file: string): string {
  return `${assetBase}/icon-packs/${encodeURIComponent(pack)}/${encodeURIComponent(file)}`
}

function isSelected(pack: string, file: string): boolean {
  return props.selected?.pack === pack && props.selected?.file === file
}

async function loadInstalledPacks() {
  loading.value = true
  const res = await api['icon-packs'].$get()
  if (res.ok) {
    const packs = await res.json() as { name: string; installed: boolean }[]
    installedPacks.value = packs.filter((p) => p.installed).map((p) => p.name)
    if (installedPacks.value.length) {
      const preferred = props.initialPack && installedPacks.value.includes(props.initialPack)
        ? props.initialPack
        : installedPacks.value[0]
      activePack.value = preferred
    }
  }
  loading.value = false
}

async function loadIcons(pack: string) {
  if (!pack) {
    icons.value = []
    return
  }
  loading.value = true
  const res = await api['icon-packs'][':name'].icons.$get({ param: { name: pack } })
  if (res.ok) {
    icons.value = await res.json() as string[]
  } else {
    icons.value = []
  }
  loading.value = false
}

function select(pack: string, file: string) {
  emit('select', { pack, file, url: iconUrl(pack, file) })
  if (props.closeOnSelect !== false) {
    emit('update:modelValue', false)
  }
}

watch(() => props.modelValue, async (open) => {
  if (open) {
    search.value = ''
    await loadInstalledPacks()
    if (activePack.value) await loadIcons(activePack.value)
  }
})

watch(activePack, (pack) => {
  if (props.modelValue && pack) {
    search.value = ''
    loadIcons(pack)
  }
})
</script>

<style scoped>
.icon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 8px;
  max-height: 420px;
  overflow-y: auto;
}

.icon-grid__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 6px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  transition: background-color 0.15s;
}

.icon-grid__item:hover {
  background: rgba(var(--v-theme-on-surface), 0.04);
}

.icon-grid__item--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.08);
}

.icon-grid__item img {
  width: 32px;
  height: 32px;
  object-fit: contain;
}

.icon-grid__label {
  width: 100%;
  font-size: 11px;
  line-height: 1.2;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.icon-grid__empty {
  grid-column: 1 / -1;
}
</style>
