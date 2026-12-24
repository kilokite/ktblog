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
            ref="colorField"
            v-model="color"
            label="图标颜色"
            density="compact"
            hide-details
            resettable
            :debounce-ms="300"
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

        <div v-else class="icon-grid-container">
          <div
            v-if="filteredGroups.length || visibleIcons.length"
            class="icon-grid"
            :class="{ 'icon-grid--lg': currentSize === 'lg' }"
          >
            <v-tooltip
              v-for="group in visibleGroups"
              :key="`group:${group.name}`"
              location="top"
              content-class="icon-selector-tooltip"
            >
              <template #activator="{ props: tooltipProps }">
                <button
                  type="button"
                  class="icon-cell icon-cell--group"
                  :class="{ 'icon-cell--lg': group.size === 'lg' }"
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
                <button
                  type="button"
                  class="icon-cell"
                  :class="{ 'icon-cell--lg': currentSize === 'lg' }"
                  v-bind="tooltipProps"
                  @click="select(icon)"
                >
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
        </div>
        <div v-if="totalPages > 1" class="d-flex justify-center mt-3">
          <v-pagination v-model="page" :length="totalPages" density="compact" />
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
import { ref, computed, watch } from 'vue'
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

type IconSize = 'sm' | 'lg'
type IconGroup = { name: string; icon: string | null; iconCount: number; size: IconSize }

/** 选择器网格每页数量 */
const PAGE_SIZE = 60

const installedPacks = ref<string[]>([])
const currentPack = ref<string | null>(null)
const currentGroup = ref<string | null>(null)
const groups = ref<IconGroup[]>([])
const icons = ref<string[]>([])
/** 当前层级图标的显示尺寸（由 API 按包/分组配置解析） */
const currentSize = ref<IconSize>('sm')
const search = ref('')
/** 图标染色颜色（由 ColorField 防抖同步，避免拖动时重渲染整页网格） */
const color = ref('')
const colorField = ref<{ flush: () => void } | null>(null)
const loading = ref(false)
const page = ref(1)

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

const totalItems = computed(() => filteredGroups.value.length + filteredIcons.value.length)
const totalPages = computed(() => Math.max(1, Math.ceil(totalItems.value / PAGE_SIZE)))

const visibleGroups = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return filteredGroups.value.slice(start, start + PAGE_SIZE)
})

/** 分组占当前页前面，图标从分组结束后接着排 */
const visibleIcons = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  const end = start + PAGE_SIZE
  const groupCount = filteredGroups.value.length
  if (end <= groupCount) return []
  return filteredIcons.value.slice(Math.max(0, start - groupCount), end - groupCount)
})

function resetDisplay() {
  page.value = 1
}

/** 校验并返回有效的 hex 颜色，非法输入返回空字符串 */
function parseColor(value: string) {
  const trimmed = value.trim()
  return /^#?[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : ''
}

/** 有效的染色颜色，用于图标预览请求 */
const activeColor = computed(() => parseColor(color.value))

/** 拼接图标固定链接的路径部分（含分组、染色与尺寸参数） */
function iconPath(
  file: string,
  colorValue = activeColor.value,
  group = currentGroup.value,
  size: IconSize = currentSize.value,
) {
  const groupSegment = group ? `${encodeURIComponent(group)}/` : ''
  const base = `/icon-packs/${currentPack.value}/${groupSegment}${encodeURIComponent(file)}`
  const params: string[] = []
  if (colorValue && file.toLowerCase().endsWith('.svg')) {
    params.push(`color=${encodeURIComponent(colorValue)}`)
  }
  if (size === 'lg') params.push('size=lg')
  return params.length ? `${base}?${params.join('&')}` : base
}

function iconUrl(file: string) {
  return `${serverOrigin}${iconPath(file)}`
}

/** 分组封面（组内第一个图标）的预览地址 */
function groupIconUrl(group: IconGroup) {
  return `${serverOrigin}${iconPath(group.icon!, activeColor.value, group.name, group.size)}`
}

async function loadPacks() {
  loading.value = true
  try {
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
  } catch {
    icons.value = []
    loading.value = false
  }
}

async function loadIcons() {
  if (!currentPack.value) return
  loading.value = true
  try {
    const res = await api['icon-packs'][':name'].icons.$get({
      param: { name: currentPack.value },
      query: currentGroup.value ? { group: currentGroup.value } : {},
    })
    if (res.ok) {
      const data = await res.json()
      groups.value = 'groups' in data ? data.groups : []
      icons.value = 'icons' in data ? data.icons : []
      currentSize.value = 'size' in data ? data.size : 'sm'
    } else {
      groups.value = []
      icons.value = []
      currentSize.value = 'sm'
    }
  } catch {
    groups.value = []
    icons.value = []
  } finally {
    resetDisplay()
    loading.value = false
  }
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
  colorField.value?.flush()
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
watch(totalPages, (length) => {
  if (page.value > length) page.value = length
})

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      search.value = ''
      color.value = ''
      currentGroup.value = null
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

/* 当前层级为大表情时加宽单元格，容纳更大的预览 */
.icon-grid--lg {
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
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

.icon-cell--lg img {
  width: 72px;
  height: 72px;
  max-width: 100%;
  max-height: 100%;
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
