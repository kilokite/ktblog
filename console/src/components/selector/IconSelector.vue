<template>
  <v-dialog :model-value="modelValue" max-width="720" @update:model-value="emit('update:modelValue', $event)">
    <v-card title="选择图标">
      <v-card-text>
        <div class="d-flex ga-2">
          <v-select
            v-model="currentPack"
            :items="installedPacks"
            label="图标包"
            density="compact"
            hide-details
            style="max-width: 200px"
            @update:model-value="onPackChange"
          />
          <v-text-field
            v-model="search"
            placeholder="搜索图标名…"
            prepend-inner-icon="mdi-magnify"
            density="compact"
            hide-details
            clearable
          />
          <ColorField
            v-model="color"
            label="图标颜色"
            density="compact"
            hide-details
            resettable
            style="max-width: 180px"
          />
        </div>

        <v-divider class="my-3" />

        <div v-if="currentGroup" class="d-flex align-center mb-2">
          <v-btn
            size="small"
            variant="text"
            prepend-icon="mdi-arrow-left"
            @click="leaveGroup"
          >
            返回
          </v-btn>
          <span class="text-subtitle-2 ml-1">{{ currentGroup }}</span>
        </div>

        <v-progress-linear v-if="loading" indeterminate />

        <div v-else ref="gridEl" class="icon-grid-container" @scroll="onScroll">
          <div v-if="filteredGroups.length || visibleIcons.length" class="icon-grid">
            <v-tooltip
              v-for="group in filteredGroups"
              :key="`group:${group.name}`"
              location="top"
              content-class="icon-selector-tooltip"
            >
              <template #activator="{ props: tooltipProps }">
                <button
                  type="button"
                  class="icon-cell icon-cell--group"
                  v-bind="tooltipProps"
                  @click="enterGroup(group.name)"
                >
                  <img
                    v-if="group.icon"
                    :src="groupIconUrl(group)"
                    :alt="group.name"
                    loading="lazy"
                  />
                  <v-icon v-else size="32">mdi-folder-outline</v-icon>
                  <v-icon class="group-badge" size="14">mdi-folder</v-icon>
                </button>
              </template>
              {{ group.name }}（{{ group.iconCount }} 个图标）
            </v-tooltip>

            <v-tooltip
              v-for="icon in visibleIcons"
              :key="icon"
              location="top"
              :open-delay="200"
              content-class="icon-selector-tooltip"
            >
              <template #activator="{ props: tooltipProps }">
                <button type="button" class="icon-cell" v-bind="tooltipProps" @click="select(icon)">
                  <img :src="iconUrl(icon)" :alt="icon" loading="lazy" />
                </button>
              </template>
              <div class="text-center">
                <img :src="iconUrl(icon)" :alt="icon" class="tooltip-preview" />
                <div>{{ icon }}</div>
              </div>
            </v-tooltip>
          </div>
          <div v-else class="text-center text-medium-emphasis py-6">
            {{ installedPacks.length ? '没有匹配的图标' : '还没有已安装的图标包' }}
          </div>
          <div v-if="hasMore" class="text-center text-caption text-medium-emphasis py-2">
            滚动加载更多（{{ visibleIcons.length }} / {{ filteredIcons.length }}）
          </div>
        </div>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn @click="emit('update:modelValue', false)">取消</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { api, serverOrigin } from '../../server'
import ColorField from '../form/ColorField.vue'

const props = defineProps<{
  modelValue: boolean
  /** 打开时默认选中的图标包 */
  pack?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  select: [icon: { pack: string; group: string | null; file: string; url: string; color: string | null }]
}>()

type IconGroup = { name: string; icon: string | null; iconCount: number }

/** 每批渲染的图标数量 */
const CHUNK_SIZE = 120

const installedPacks = ref<string[]>([])
const currentPack = ref<string | null>(null)
const currentGroup = ref<string | null>(null)
const groups = ref<IconGroup[]>([])
const icons = ref<string[]>([])
const search = ref('')
const color = ref('')
/** 防抖后的颜色，用于图标预览请求 */
const debouncedColor = ref('')
const loading = ref(false)
const displayCount = ref(CHUNK_SIZE)
const gridEl = ref<HTMLElement | null>(null)

const filteredIcons = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase()
  if (!q) return icons.value
  return icons.value.filter((f) => f.toLowerCase().includes(q))
})

const filteredGroups = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase()
  if (!q) return groups.value
  return groups.value.filter((g) => g.name.toLowerCase().includes(q))
})

const visibleIcons = computed(() => filteredIcons.value.slice(0, displayCount.value))

const hasMore = computed(() => filteredIcons.value.length > displayCount.value)

/** 重置分批渲染进度并把列表滚回顶部 */
function resetDisplay() {
  displayCount.value = CHUNK_SIZE
  gridEl.value?.scrollTo({ top: 0 })
}

function onScroll() {
  const el = gridEl.value
  if (!el || !hasMore.value) return
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 100) {
    displayCount.value += CHUNK_SIZE
  }
}

let colorDebounceTimer: ReturnType<typeof setTimeout> | undefined

/** 校验并返回有效的 hex 颜色，非法输入返回空字符串 */
function parseColor(value: string) {
  const trimmed = value.trim()
  return /^#?[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : ''
}

/** 有效的染色颜色（防抖后），仅用于图标预览请求 */
const activeColor = computed(() => parseColor(debouncedColor.value))

watch(color, (value) => {
  clearTimeout(colorDebounceTimer)
  colorDebounceTimer = setTimeout(() => {
    debouncedColor.value = value
  }, 300)
})

onUnmounted(() => clearTimeout(colorDebounceTimer))

/** 拼接图标固定链接的路径部分（含分组与染色参数） */
function iconPath(file: string, colorValue = activeColor.value, group = currentGroup.value) {
  const groupSegment = group ? `${encodeURIComponent(group)}/` : ''
  const base = `/icon-packs/${currentPack.value}/${groupSegment}${encodeURIComponent(file)}`
  if (colorValue && file.toLowerCase().endsWith('.svg')) {
    return `${base}?color=${encodeURIComponent(colorValue)}`
  }
  return base
}

function iconUrl(file: string) {
  return `${serverOrigin}${iconPath(file)}`
}

/** 分组封面（组内第一个图标）的预览地址 */
function groupIconUrl(group: IconGroup) {
  return `${serverOrigin}${iconPath(group.icon!, activeColor.value, group.name)}`
}

async function loadPacks() {
  loading.value = true
  const res = await api['icon-packs'].$get()
  if (res.ok) {
    const list = await res.json()
    installedPacks.value = list.filter((p) => p.installed).map((p) => p.name)
    currentPack.value =
      props.pack && installedPacks.value.includes(props.pack)
        ? props.pack
        : installedPacks.value[0] ?? null
  }
  if (currentPack.value) {
    await loadIcons()
  } else {
    icons.value = []
    loading.value = false
  }
}

async function loadIcons() {
  if (!currentPack.value) return
  loading.value = true
  const res = await api['icon-packs'][':name'].icons.$get({
    param: { name: currentPack.value },
    query: currentGroup.value ? { group: currentGroup.value } : {},
  })
  if (res.ok) {
    const data = await res.json()
    groups.value = 'groups' in data ? data.groups : []
    icons.value = 'icons' in data ? data.icons : []
  } else {
    groups.value = []
    icons.value = []
  }
  resetDisplay()
  loading.value = false
}

function onPackChange() {
  currentGroup.value = null
  search.value = ''
  loadIcons()
}

function enterGroup(name: string) {
  currentGroup.value = name
  search.value = ''
  loadIcons()
}

function leaveGroup() {
  currentGroup.value = null
  search.value = ''
  loadIcons()
}

function select(file: string) {
  if (!currentPack.value) return
  const selectedColor = parseColor(color.value)
  emit('select', {
    pack: currentPack.value,
    group: currentGroup.value,
    file,
    url: iconPath(file, selectedColor),
    color: selectedColor || null,
  })
  emit('update:modelValue', false)
}

watch(search, () => resetDisplay())

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      search.value = ''
      color.value = ''
      debouncedColor.value = ''
      currentGroup.value = null
      clearTimeout(colorDebounceTimer)
      loadPacks()
    }
  },
)
</script>

<style scoped>
.icon-grid-container {
  max-height: 400px;
  overflow-y: auto;
}

.icon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(56px, 1fr));
  gap: 4px;
}

.icon-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.icon-cell:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.08);
}

.icon-cell img {
  width: 32px;
  height: 32px;
  object-fit: contain;
}

.icon-cell--group {
  position: relative;
  background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.group-badge {
  position: absolute;
  right: 4px;
  bottom: 4px;
  opacity: 0.7;
}
</style>

<style>
/* tooltip 挂载在 body 上，需全局样式 */
.icon-selector-tooltip {
  color: #fff !important;
}

.icon-selector-tooltip .tooltip-preview {
  display: block;
  width: 128px;
  height: 128px;
  object-fit: contain;
  margin: 4px auto;
}
</style>
