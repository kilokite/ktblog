<template>
  <div class="console-page console-page--with-fab">
    <div class="console-page-header">
      <div>
        <div class="d-flex align-center ga-2">
          <div class="console-page-title">个人页</div>
          <v-chip v-if="isDirty" size="x-small" color="warning" variant="tonal">
            有未保存修改
          </v-chip>
        </div>
        <div class="console-page-subtitle">配置前台 /profile 页面的背景、简介与可排序内容块</div>
      </div>

      <div class="d-flex align-center ga-2">
        <v-btn
          v-if="isDirty"
          variant="text"
          size="small"
          prepend-icon="mdi-restore"
          @click="resetForm"
        >
          撤销修改
        </v-btn>
        <v-btn
          variant="text"
          size="small"
          prepend-icon="mdi-open-in-new"
          :href="frontUrl('/profile')"
          target="_blank"
          rel="noopener noreferrer"
        >
          查看个人页
        </v-btn>
      </div>
    </div>

    <v-btn
      :color="saveResultColor"
      :loading="saving"
      :disabled="loading || loadFailed || (!isDirty && saveResult === null)"
      class="save-fab"
      elevation="4"
      @click="save"
    >
      <template #prepend>
        <v-icon v-if="saveResult === 'ok'">mdi-check</v-icon>
        <v-icon v-else-if="saveResult === 'fail'">mdi-close</v-icon>
        <v-icon v-else>mdi-content-save-outline</v-icon>
      </template>
      {{ isDirty ? '保存修改' : '已保存' }}
      <template #append>
        <span class="text-caption ml-1" style="opacity: 0.78">Ctrl+S</span>
      </template>
    </v-btn>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-1" />
    <v-alert v-else-if="loadFailed" type="error" variant="tonal" class="mt-4">
      配置加载失败，已禁止保存，请刷新后重试。
    </v-alert>

    <div v-else class="mt-4 profile-form-wrap">
      <div class="section-header">
        <div class="text-subtitle-2">页面外观</div>
        <div class="text-caption text-medium-emphasis">页面背景与左侧信息栏的简介文字</div>
      </div>
      <IconImageField v-model="profileConfig.backgroundUrl" label="背景图 URL" />
      <v-textarea v-model="profileConfig.description" label="简介文字" rows="3" auto-grow />

      <v-divider class="my-4" />

      <div class="d-flex align-center justify-space-between flex-wrap ga-2">
        <div>
          <div class="text-subtitle-2">内容块（{{ profileConfig.content.length }}）</div>
          <div class="text-caption text-medium-emphasis">点击标题行展开编辑，拖动左侧手柄可调整前台的显示顺序</div>
        </div>
        <div v-if="profileConfig.content.length" class="d-flex ga-1">
          <v-btn variant="text" size="x-small" @click="expandAll">全部展开</v-btn>
          <v-btn variant="text" size="x-small" @click="collapseAll">全部收起</v-btn>
        </div>
      </div>

      <div v-if="!profileConfig.content.length" class="text-center text-caption text-medium-emphasis pt-6">
        暂无内容块，点击下方「添加内容块」创建
      </div>

      <div ref="blockListEl" class="mt-1">
        <draggable v-model="profileConfig.content" :item-key="getStableKey" handle=".block-drag-handle">
          <template #item="{ element: block, index }">
            <div class="profile-block">
              <v-divider v-if="index > 0" />

              <div class="block-header d-flex align-center justify-space-between py-2" @click="toggleBlock(block)">
                <div class="d-flex align-center ga-2">
                  <v-icon class="block-drag-handle text-medium-emphasis" size="small" style="cursor: grab" @click.stop>
                    mdi-drag-vertical
                  </v-icon>
                  <v-icon size="small" class="text-medium-emphasis">{{ blockTypeMeta(block.type).icon }}</v-icon>
                  <div>
                    <div class="text-subtitle-2">{{ blockTypeMeta(block.type).label }}</div>
                    <div class="text-caption text-medium-emphasis">{{ blockSummary(block) }}</div>
                  </div>
                </div>
                <div class="d-flex align-center">
                  <v-tooltip text="删除内容块" location="top">
                    <template #activator="{ props: tip }">
                      <v-btn v-bind="tip" icon variant="text" size="small" @click.stop="removeBlock(index)">
                        <v-icon size="small">mdi-delete-outline</v-icon>
                      </v-btn>
                    </template>
                  </v-tooltip>
                  <v-icon size="small" class="text-medium-emphasis ml-1">
                    {{ isExpanded(block) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}
                  </v-icon>
                </div>
              </div>

              <v-expand-transition>
                <div v-show="isExpanded(block)">
                  <div class="pb-4">
                    <!-- title -->
                    <template v-if="block.type === 'title'">
                      <v-text-field
                        v-model="block.text"
                        label="标题文字"
                        density="compact"
                        hide-details
                        class="entry-focus mt-1"
                      />
                    </template>

                    <!-- item-list -->
                    <template v-else-if="block.type === 'item-list'">
                      <draggable v-model="block.items" :item-key="getStableKey" handle=".entry-drag-handle">
                        <template #item="{ element: item, index: i }">
                          <div class="entry entry-row d-flex ga-2 py-2">
                            <v-icon class="entry-drag-handle text-medium-emphasis mt-2" size="small" style="cursor: grab">
                              mdi-drag-vertical
                            </v-icon>
                            <div class="flex-grow-1 min-w-0">
                              <div class="field-row">
                                <v-tooltip text="选择图标" location="top">
                                  <template #activator="{ props: tip }">
                                    <v-btn v-bind="tip" variant="outlined" class="symbol-btn" @click="openIconSelector(item)">
                                      <img v-if="symbolIconUrl(item.symbol)" :src="symbolIconUrl(item.symbol)!" alt="" />
                                      <span v-else-if="item.symbol">{{ item.symbol }}</span>
                                      <v-icon v-else class="text-medium-emphasis">mdi-emoticon-plus-outline</v-icon>
                                    </v-btn>
                                  </template>
                                </v-tooltip>
                                <ColorField v-model="item.color" label="图标底色" density="compact" hide-details class="field-color" />
                                <v-text-field v-model="item.title" label="标题" density="compact" hide-details class="entry-focus field-grow" />
                              </div>
                              <div class="field-row mt-2">
                                <v-text-field v-model="item.description" label="描述" density="compact" hide-details class="field-grow" />
                                <v-text-field v-model="item.link" label="链接" density="compact" hide-details class="field-grow" />
                              </div>
                              <IconImageField
                                v-model="item.imageUrl"
                                label="封面图 URL（可选，配置后显示为宽卡）"
                                density="compact"
                                hide-details
                                class="mt-2"
                              />
                            </div>
                            <v-tooltip text="删除条目" location="top">
                              <template #activator="{ props: tip }">
                                <v-btn v-bind="tip" icon variant="text" size="small" class="mt-1" @click="block.items.splice(i, 1)">
                                  <v-icon size="small">mdi-delete-outline</v-icon>
                                </v-btn>
                              </template>
                            </v-tooltip>
                          </div>
                        </template>
                      </draggable>
                    </template>

                    <!-- tag-list -->
                    <template v-else-if="block.type === 'tag-list'">
                      <draggable v-model="block.tags" :item-key="getStableKey" handle=".entry-drag-handle">
                        <template #item="{ element: tag, index: i }">
                          <div class="entry entry-row d-flex align-start ga-2 py-2">
                            <v-icon class="entry-drag-handle text-medium-emphasis mt-2" size="small" style="cursor: grab">
                              mdi-drag-vertical
                            </v-icon>
                            <div class="field-row flex-grow-1 min-w-0">
                              <v-tooltip text="选择图标" location="top">
                                <template #activator="{ props: tip }">
                                  <v-btn v-bind="tip" variant="outlined" class="symbol-btn" @click="openIconSelector(tag)">
                                    <img v-if="symbolIconUrl(tag.symbol)" :src="symbolIconUrl(tag.symbol)!" alt="" />
                                    <span v-else-if="tag.symbol">{{ tag.symbol }}</span>
                                    <v-icon v-else class="text-medium-emphasis">mdi-emoticon-plus-outline</v-icon>
                                  </v-btn>
                                </template>
                              </v-tooltip>
                              <ColorField v-model="tag.color" label="颜色" density="compact" hide-details class="field-color" />
                              <v-text-field v-model="tag.text" label="文字" density="compact" hide-details class="entry-focus field-grow" />
                            </div>
                            <v-tooltip text="删除标签" location="top">
                              <template #activator="{ props: tip }">
                                <v-btn v-bind="tip" icon variant="text" size="small" class="mt-1" @click="block.tags.splice(i, 1)">
                                  <v-icon size="small">mdi-delete-outline</v-icon>
                                </v-btn>
                              </template>
                            </v-tooltip>
                          </div>
                        </template>
                      </draggable>
                    </template>

                    <!-- column-list -->
                    <template v-else-if="block.type === 'column-list'">
                      <draggable v-model="block.columns" :item-key="getStableKey" handle=".entry-drag-handle">
                        <template #item="{ element: col, index: i }">
                          <div class="entry entry-row d-flex ga-2 py-2">
                            <v-icon class="entry-drag-handle text-medium-emphasis mt-2" size="small" style="cursor: grab">
                              mdi-drag-vertical
                            </v-icon>
                            <div class="flex-grow-1 min-w-0">
                              <div class="field-row">
                                <v-text-field v-model="col.label" label="角标（如 128 篇文章）" density="compact" hide-details class="field-label" />
                                <v-text-field v-model="col.title" label="标题" density="compact" hide-details class="entry-focus field-grow" />
                              </div>
                              <v-textarea v-model="col.description" label="描述" density="compact" hide-details rows="2" auto-grow class="mt-2" />
                              <div class="field-row mt-2">
                                <IconImageField v-model="col.imageUrl" label="封面图 URL" density="compact" hide-details class="field-grow" />
                                <v-text-field v-model="col.link" label="链接" density="compact" hide-details class="field-grow" />
                              </div>
                            </div>
                            <v-tooltip text="删除专栏" location="top">
                              <template #activator="{ props: tip }">
                                <v-btn v-bind="tip" icon variant="text" size="small" class="mt-1" @click="block.columns.splice(i, 1)">
                                  <v-icon size="small">mdi-delete-outline</v-icon>
                                </v-btn>
                              </template>
                            </v-tooltip>
                          </div>
                        </template>
                      </draggable>
                    </template>

                    <div v-if="block.type !== 'title'" class="d-flex justify-center mt-2">
                      <v-btn variant="tonal" color="primary" size="small" @click="addEntry(block, index)">
                        <v-icon start>mdi-plus</v-icon>
                        {{ blockTypeMeta(block.type).addLabel }}
                      </v-btn>
                    </div>
                  </div>
                </div>
              </v-expand-transition>
            </div>
          </template>
        </draggable>
      </div>

      <v-divider v-if="profileConfig.content.length" />

      <div class="d-flex justify-center mt-4 pb-4">
        <v-menu>
          <template #activator="{ props }">
            <v-btn variant="tonal" color="primary" v-bind="props">
              <v-icon start>mdi-plus</v-icon>
              添加内容块
            </v-btn>
          </template>
          <v-list density="compact" bg-color="surface-light">
            <v-list-item
              v-for="opt in blockTypeOptions"
              :key="opt.type"
              :title="opt.label"
              :subtitle="opt.hint"
              :prepend-icon="opt.icon"
              @click="addBlock(opt.type)"
            />
          </v-list>
        </v-menu>
      </div>
    </div>

    <IconSelector v-model="showIconSelector" @select="onIconSelect" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import draggable from 'vuedraggable'
import type { SiteConfig } from '@server/lib/site-config-schema'
import ColorField from '../components/form/ColorField.vue'
import IconImageField from '../components/form/IconImageField.vue'
import IconSelector from '../components/selector/IconSelector.vue'
import { useUnsavedGuard } from '../composables/useUnsavedGuard'
import { extractErrorMessage, frontUrl, getStableKey } from '../lib/format'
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

/**
 * 内容块折叠头部的摘要文字。
 * @param block 内容块
 * @returns 标题块返回其文字，列表块返回条目数量描述
 */
function blockSummary(block: ProfileContentBlock) {
  if (block.type === 'title') return block.text || '（未填写标题）'
  if (block.type === 'item-list') return `${block.items.length} 个链接`
  if (block.type === 'tag-list') return `${block.tags.length} 个标签`
  return `${block.columns.length} 个专栏`
}

/** 已展开的内容块集合，以块对象为键，拖拽排序后状态不丢失 */
const expandedBlocks = reactive(new WeakSet<object>())

function isExpanded(block: object) {
  return expandedBlocks.has(block)
}

function toggleBlock(block: object) {
  if (expandedBlocks.has(block)) expandedBlocks.delete(block)
  else expandedBlocks.add(block)
}

function expandAll() {
  for (const block of profileConfig.value.content) expandedBlocks.add(block)
}

function collapseAll() {
  for (const block of profileConfig.value.content) expandedBlocks.delete(block)
}

const blockListEl = ref<HTMLElement | null>(null)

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

const savedSnapshot = ref(JSON.stringify(profileConfig.value))
const isDirty = computed(
  () => !loading.value && !loadFailed.value && JSON.stringify(profileConfig.value) !== savedSnapshot.value,
)

useUnsavedGuard(isDirty, '个人页存在尚未保存的更改，确定要离开吗？')

async function load() {
  loading.value = true
  try {
    const res = await api['site-config'].$get()
    if (res.ok) {
      const data = (await res.json()) as SiteConfig
      const profile: ProfilePageConfig = {
        backgroundUrl: data.renderUi.pages.profile.backgroundUrl ?? '',
        description: data.renderUi.pages.profile.description ?? '',
        content: (data.renderUi.pages.profile.content ?? []) as ProfileContentBlock[],
      }
      profileConfig.value = profile
      savedSnapshot.value = JSON.stringify(profile)
      loadFailed.value = false
    } else {
      loadFailed.value = true
    }
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

function resetForm() {
  profileConfig.value = JSON.parse(savedSnapshot.value) as ProfilePageConfig
  toast.info('已撤销未保存的修改')
}

async function save() {
  if (saving.value || loading.value || loadFailed.value) return
  saving.value = true
  clearTimeout(saveResultTimer)
  saveResult.value = null

  try {
    const res = await api['site-config'].$put({
      json: {
        renderUi: {
          pages: {
            profile: profileConfig.value,
          },
        },
      },
    })
    if (res.ok) {
      savedSnapshot.value = JSON.stringify(profileConfig.value)
      saveResult.value = 'ok'
      toast.success('个人页已保存')
    } else {
      saveResult.value = 'fail'
      toast.error(await extractErrorMessage(res, '保存失败'))
    }
  } catch {
    saveResult.value = 'fail'
    toast.error('网络异常，保存失败')
  } finally {
    saving.value = false
    saveResultTimer = setTimeout(() => { saveResult.value = null }, 2000)
  }
}

/** 在列表末尾添加内容块，自动展开并滚动到可见位置 */
function addBlock(type: BlockType) {
  const content = profileConfig.value.content
  if (type === 'item-list') {
    content.push({ type: 'item-list', items: [] })
  } else if (type === 'tag-list') {
    content.push({ type: 'tag-list', tags: [] })
  } else if (type === 'column-list') {
    content.push({ type: 'column-list', columns: [] })
  } else {
    content.push({ type: 'title', text: '' })
  }
  expandedBlocks.add(content[content.length - 1]!)
  nextTick(() => {
    const blocks = blockListEl.value?.querySelectorAll('.profile-block')
    blocks?.[blocks.length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    focusEntryField(content.length - 1)
  })
}

function removeBlock(index: number) {
  profileConfig.value.content.splice(index, 1)
}

/** 向列表类内容块追加一个带默认值的空条目，并聚焦其主输入框 */
function addEntry(block: ProfileContentBlock, blockIndex: number) {
  if (block.type === 'item-list') {
    block.items.push({ symbol: '', color: '#3a6bff', title: '', description: '', link: '', imageUrl: '' })
  } else if (block.type === 'tag-list') {
    block.tags.push({ symbol: '', text: '', color: '#5762ff' })
  } else if (block.type === 'column-list') {
    block.columns.push({ label: '', title: '', description: '', imageUrl: '', link: '' })
  }
  nextTick(() => focusEntryField(blockIndex))
}

/**
 * 聚焦指定内容块中最后一个带 entry-focus 标记的输入框。
 * @param blockIndex 内容块在列表中的下标
 */
function focusEntryField(blockIndex: number) {
  const blockEl = blockListEl.value?.querySelectorAll('.profile-block')[blockIndex]
  const fields = blockEl?.querySelectorAll<HTMLInputElement>('.entry-focus input')
  fields?.[fields.length - 1]?.focus()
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
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    save()
  }
}

onMounted(() => {
  load()
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  clearTimeout(saveResultTimer)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.save-fab {
  position: fixed;
  right: 28px;
  bottom: 28px;
  z-index: 10;
}

.section-header {
  margin-bottom: 12px;
}

.profile-form-wrap {
  max-width: 960px;
}

.min-w-0 {
  min-width: 0;
}

.field-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.field-grow {
  flex: 1 1 200px;
  min-width: 0;
}

.field-color {
  flex: 0 1 170px;
  min-width: 140px;
}

.field-label {
  flex: 0 1 200px;
  min-width: 150px;
}

.block-header {
  cursor: pointer;
  user-select: none;
  border-radius: 4px;
  margin: 0 -8px;
  padding-left: 8px;
  padding-right: 8px;
}

.block-header:hover {
  background: rgba(var(--v-theme-on-surface), 0.04);
}

.entry-row + .entry-row {
  border-top: 1px dashed rgba(var(--v-border-color), var(--v-border-opacity));
}

.symbol-btn {
  width: 40px;
  height: 40px;
  min-width: 40px;
  padding: 0;
  flex-shrink: 0;
}

.symbol-btn img {
  width: 24px;
  height: 24px;
  object-fit: contain;
}

@media (max-width: 600px) {
  .save-fab {
    right: 16px;
    bottom: 16px;
  }

  .field-color,
  .field-label,
  .field-grow {
    flex: 1 1 100%;
  }
}
</style>
