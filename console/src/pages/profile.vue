<template>
  <div class="pa-4">
    <div class="mb-4">
      <div class="text-h6">个人页</div>
      <div class="text-caption text-medium-emphasis">配置前台 /profile 页面的背景、简介与内容块</div>
    </div>

    <v-btn :color="saveResultColor" :loading="saving" :disabled="loading || loadFailed" @click="save" style="position: fixed; right: 32px; bottom: 32px; z-index: 10">
      <template #prepend>
        <v-icon v-if="saveResult === 'ok'">mdi-check</v-icon>
        <v-icon v-else-if="saveResult === 'fail'">mdi-close</v-icon>
      </template>
      保存
      <template #append>
        <span class="text-caption text-medium-emphasis ml-1">Ctrl+S</span>
      </template>
    </v-btn>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-2" />
    <v-alert v-else-if="loadFailed" type="error" variant="tonal" class="mt-4">
      配置加载失败，已禁止保存，请刷新后重试。
    </v-alert>

    <div v-else class="mt-4" style="max-width: 880px">
      <div class="section-header">
        <div class="text-subtitle-2">页面外观</div>
        <div class="text-caption text-medium-emphasis">页面背景与左侧信息栏的简介文字</div>
      </div>
      <v-text-field v-model="profileConfig.backgroundUrl" label="背景图 URL" />
      <v-textarea v-model="profileConfig.description" label="简介文字" rows="3" auto-grow />

      <v-divider class="my-4" />

      <div class="d-flex align-center justify-space-between">
        <div>
          <div class="text-subtitle-2">内容块</div>
          <div class="text-caption text-medium-emphasis">拖动左侧手柄可调整前台的显示顺序</div>
        </div>
        <v-menu>
          <template #activator="{ props }">
            <v-btn variant="text" color="primary" size="small" v-bind="props">
              <v-icon start>mdi-plus</v-icon>
              添加
            </v-btn>
          </template>
          <v-list density="compact">
            <v-list-item
              v-for="opt in blockTypeOptions"
              :key="opt.type"
              :title="opt.label"
              :prepend-icon="opt.icon"
              @click="addBlock(opt.type)"
            />
          </v-list>
        </v-menu>
      </div>

      <div v-if="!profileConfig.content.length" class="text-center text-caption text-medium-emphasis py-6">
        暂无内容块，点击右上角“添加”创建
      </div>

      <draggable v-model="profileConfig.content" item-key="_idx" handle=".block-drag-handle">
        <template #item="{ element: block, index }">
          <div>
            <v-divider v-if="index > 0" class="my-4" />

            <div class="d-flex align-center justify-space-between" :class="{ 'mt-3': index === 0 }">
              <div class="d-flex align-center ga-2">
                <v-icon class="block-drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                <div>
                  <div class="text-subtitle-2">{{ blockTypeMeta(block.type).label }}</div>
                  <div class="text-caption text-medium-emphasis">{{ blockTypeMeta(block.type).hint }}</div>
                </div>
              </div>
              <div class="d-flex align-center">
                <v-btn
                  v-if="block.type !== 'title'"
                  variant="text"
                  color="primary"
                  size="small"
                  @click="addEntry(block)"
                >
                  <v-icon start>mdi-plus</v-icon>
                  {{ blockTypeMeta(block.type).addLabel }}
                </v-btn>
                <v-btn icon variant="text" size="small" @click="removeBlock(index)">
                  <v-icon size="small">mdi-delete-outline</v-icon>
                </v-btn>
              </div>
            </div>

            <!-- title -->
            <template v-if="block.type === 'title'">
              <v-text-field v-model="block.text" label="标题文字" density="compact" hide-details class="mt-3" />
            </template>

            <!-- item-list -->
            <template v-else-if="block.type === 'item-list'">
              <div v-if="!block.items.length" class="text-center text-caption text-medium-emphasis py-4">
                暂无链接，点击右侧“{{ blockTypeMeta(block.type).addLabel }}”创建
              </div>
              <draggable v-model="block.items" item-key="_idx" handle=".entry-drag-handle" class="mt-2">
                <template #item="{ element: item, index: i }">
                  <div class="entry-row d-flex ga-2 py-2">
                    <v-icon class="entry-drag-handle text-medium-emphasis mt-2" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                    <div class="flex-grow-1">
                      <div class="d-flex ga-2">
                        <v-btn variant="outlined" class="symbol-btn" @click="openIconSelector(item)">
                          <img v-if="symbolIconUrl(item.symbol)" :src="symbolIconUrl(item.symbol)!" alt="" />
                          <span v-else-if="item.symbol">{{ item.symbol }}</span>
                          <v-icon v-else class="text-medium-emphasis">mdi-emoticon-plus-outline</v-icon>
                        </v-btn>
                        <ColorField v-model="item.color" label="图标底色" density="compact" hide-details />
                        <v-text-field v-model="item.title" label="标题" density="compact" hide-details />
                      </div>
                      <div class="d-flex ga-2 mt-2">
                        <v-text-field v-model="item.description" label="描述" density="compact" hide-details />
                        <v-text-field v-model="item.link" label="链接" density="compact" hide-details />
                      </div>
                      <v-text-field
                        v-model="item.imageUrl"
                        label="封面图 URL（可选，配置后显示为宽卡）"
                        density="compact"
                        hide-details
                        class="mt-2"
                      />
                    </div>
                    <v-btn icon variant="text" size="small" class="mt-1" @click="block.items.splice(i, 1)">
                      <v-icon size="small">mdi-delete-outline</v-icon>
                    </v-btn>
                  </div>
                </template>
              </draggable>
            </template>

            <!-- tag-list -->
            <template v-else-if="block.type === 'tag-list'">
              <div v-if="!block.tags.length" class="text-center text-caption text-medium-emphasis py-4">
                暂无标签，点击右侧“{{ blockTypeMeta(block.type).addLabel }}”创建
              </div>
              <draggable v-model="block.tags" item-key="_idx" handle=".entry-drag-handle" class="mt-2">
                <template #item="{ element: tag, index: i }">
                  <div class="d-flex align-center ga-2 py-1">
                    <v-icon class="entry-drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                    <v-btn variant="outlined" class="symbol-btn" @click="openIconSelector(tag)">
                      <img v-if="symbolIconUrl(tag.symbol)" :src="symbolIconUrl(tag.symbol)!" alt="" />
                      <span v-else-if="tag.symbol">{{ tag.symbol }}</span>
                      <v-icon v-else class="text-medium-emphasis">mdi-emoticon-plus-outline</v-icon>
                    </v-btn>
                    <ColorField v-model="tag.color" label="颜色" density="compact" hide-details />
                    <v-text-field v-model="tag.text" label="文字" density="compact" hide-details />
                    <v-btn icon variant="text" size="small" @click="block.tags.splice(i, 1)">
                      <v-icon size="small">mdi-delete-outline</v-icon>
                    </v-btn>
                  </div>
                </template>
              </draggable>
            </template>

            <!-- column-list -->
            <template v-else-if="block.type === 'column-list'">
              <div v-if="!block.columns.length" class="text-center text-caption text-medium-emphasis py-4">
                暂无专栏，点击右侧“{{ blockTypeMeta(block.type).addLabel }}”创建
              </div>
              <draggable v-model="block.columns" item-key="_idx" handle=".entry-drag-handle" class="mt-2">
                <template #item="{ element: col, index: i }">
                  <div class="entry-row d-flex ga-2 py-2">
                    <v-icon class="entry-drag-handle text-medium-emphasis mt-2" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                    <div class="flex-grow-1">
                      <div class="d-flex ga-2">
                        <v-text-field v-model="col.label" label="角标（如 128 篇文章）" density="compact" hide-details style="max-width: 200px" />
                        <v-text-field v-model="col.title" label="标题" density="compact" hide-details />
                      </div>
                      <v-textarea v-model="col.description" label="描述" density="compact" hide-details rows="2" auto-grow class="mt-2" />
                      <div class="d-flex ga-2 mt-2">
                        <v-text-field v-model="col.imageUrl" label="封面图 URL" density="compact" hide-details />
                        <v-text-field v-model="col.link" label="链接（暂未启用跳转）" density="compact" hide-details />
                      </div>
                    </div>
                    <v-btn icon variant="text" size="small" class="mt-1" @click="block.columns.splice(i, 1)">
                      <v-icon size="small">mdi-delete-outline</v-icon>
                    </v-btn>
                  </div>
                </template>
              </draggable>
            </template>
          </div>
        </template>
      </draggable>
    </div>

    <IconSelector v-model="showIconSelector" @select="onIconSelect" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import draggable from 'vuedraggable'
import ColorField from '../components/form/ColorField.vue'
import IconSelector from '../components/selector/IconSelector.vue'
import { api, serverOrigin } from '../server'

type ProfileItem = { symbol: string; color: string; title: string; description: string; link: string; imageUrl: string }
type ProfileTag = { symbol: string; text: string; color: string }
type ProfileColumn = { label: string; title: string; description: string; imageUrl: string; link: string }
type ProfileContentBlock =
  | { type: 'item-list'; items: ProfileItem[] }
  | { type: 'tag-list'; tags: ProfileTag[] }
  | { type: 'title'; text: string }
  | { type: 'column-list'; columns: ProfileColumn[] }
type BlockType = ProfileContentBlock['type']

interface ProfilePageConfig {
  backgroundUrl: string
  description: string
  content: ProfileContentBlock[]
}

const blockTypeOptions: { type: BlockType; label: string; hint: string; icon: string; addLabel: string }[] = [
  { type: 'title', label: '标题', hint: '一行区块标题文字', icon: 'mdi-format-title', addLabel: '' },
  { type: 'item-list', label: '链接列表', hint: '方形链接卡片，配置封面图后显示为宽卡', icon: 'mdi-card-outline', addLabel: '添加链接' },
  { type: 'tag-list', label: '标签列表', hint: '一排胶囊形标签', icon: 'mdi-tag-multiple-outline', addLabel: '添加标签' },
  { type: 'column-list', label: '专栏列表', hint: '带角标、描述与封面图的专栏卡片', icon: 'mdi-view-column-outline', addLabel: '添加专栏' },
]

function blockTypeMeta(type: BlockType) {
  return blockTypeOptions.find((opt) => opt.type === type)!
}

const loading = ref(false)
const loadFailed = ref(false)
const saving = ref(false)
const saveResult = ref<'ok' | 'fail' | null>(null)
let saveResultTimer: ReturnType<typeof setTimeout> | undefined

const saveResultColor = computed(() => {
  if (saveResult.value === 'ok') return 'success'
  if (saveResult.value === 'fail') return 'error'
  return 'primary'
})

const profileConfig = ref<ProfilePageConfig>({
  backgroundUrl: '',
  description: '',
  content: [],
})

let fullConfig = {} as Record<string, unknown>

onMounted(async () => {
  loading.value = true
  const res = await api['site-config'].$get()
  if (res.ok) {
    fullConfig = await res.json() as Record<string, unknown>
    const renderUi = (fullConfig.renderUi ?? {}) as Record<string, unknown>
    const pages = (renderUi.pages ?? {}) as Record<string, unknown>
    const profile = (pages.profile ?? { backgroundUrl: '', content: [] }) as ProfilePageConfig
    profile.description ??= ''
    profileConfig.value = profile
    loadFailed.value = false
  } else {
    loadFailed.value = true
  }
  loading.value = false
})

async function save() {
  if (saving.value) return
  saving.value = true
  clearTimeout(saveResultTimer)
  saveResult.value = null

  const renderUi = { ...((fullConfig.renderUi ?? {}) as Record<string, unknown>) }
  const pages = { ...((renderUi.pages ?? {}) as Record<string, unknown>) }
  pages.profile = profileConfig.value
  renderUi.pages = pages
  const payload = { ...fullConfig, renderUi }

  const res = await api['site-config'].$put({ json: payload as never })
  saving.value = false
  saveResult.value = res.ok ? 'ok' : 'fail'
  if (res.ok) fullConfig = payload
  saveResultTimer = setTimeout(() => { saveResult.value = null }, 2000)
}

function addBlock(type: BlockType) {
  if (type === 'item-list') {
    profileConfig.value.content.push({ type: 'item-list', items: [] })
  } else if (type === 'tag-list') {
    profileConfig.value.content.push({ type: 'tag-list', tags: [] })
  } else if (type === 'column-list') {
    profileConfig.value.content.push({ type: 'column-list', columns: [] })
  } else {
    profileConfig.value.content.push({ type: 'title', text: '' })
  }
}

function removeBlock(index: number) {
  profileConfig.value.content.splice(index, 1)
}

/** 向列表类内容块追加一个带默认值的空条目 */
function addEntry(block: ProfileContentBlock) {
  if (block.type === 'item-list') {
    block.items.push({ symbol: '', color: '#3a6bff', title: '', description: '', link: '', imageUrl: '' })
  } else if (block.type === 'tag-list') {
    block.tags.push({ symbol: '', text: '', color: '#5762ff' })
  } else if (block.type === 'column-list') {
    block.columns.push({ label: '', title: '', description: '', imageUrl: '', link: '' })
  }
}

const showIconSelector = ref(false)
/** 当前正在选择图标的条目（链接项或标签） */
let iconTarget: { symbol: string } | null = null

function openIconSelector(target: { symbol: string }) {
  iconTarget = target
  showIconSelector.value = true
}

function onIconSelect(icon: { url: string }) {
  if (iconTarget) iconTarget.symbol = icon.url
}

/**
 * 将符号字段解析为图标预览地址。
 * @param symbol 符号值，图标固定链接（/icon-packs/ 开头）或普通文字
 * @returns 图标的完整 URL；非图标链接时返回 null
 */
function symbolIconUrl(symbol: string) {
  return symbol.startsWith('/icon-packs/') ? `${serverOrigin}${symbol}` : null
}

function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    save()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.section-header {
  margin-bottom: 12px;
}

.entry-row + .entry-row {
  border-top: 1px dashed rgba(0, 0, 0, 0.08);
}

.symbol-btn {
  width: 40px;
  height: 40px;
  min-width: 40px;
  padding: 0;
}

.symbol-btn img {
  width: 24px;
  height: 24px;
  object-fit: contain;
}
</style>
