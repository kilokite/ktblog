<template>
  <div
    class="console-page"
    :class="{ 'drop-active': dragging }"
    @dragover.prevent="onDragOver"
    @dragleave.prevent="onDragLeave"
    @drop.prevent="onDrop"
  >
    <div class="console-page-header">
      <div>
        <div class="console-page-title">图床</div>
        <div class="console-page-subtitle">
          共 {{ total }} 张图片，支持点击上传、拖拽文件或直接 Ctrl+V 粘贴上传
        </div>
      </div>

      <div class="d-flex align-center flex-wrap ga-2">
        <v-text-field
          v-model="search"
          placeholder="搜索文件名…"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          hide-details
          clearable
          class="search-input"
        />

        <v-btn
          v-if="items.length"
          :variant="selectMode ? 'tonal' : 'text'"
          :color="selectMode ? 'primary' : undefined"
          size="small"
          prepend-icon="mdi-checkbox-multiple-marked-outline"
          @click="toggleSelectMode"
        >
          {{ selectMode ? '退出批量' : '批量管理' }}
        </v-btn>

        <v-btn
          color="primary"
          prepend-icon="mdi-upload"
          :loading="uploading"
          :disabled="!configured"
          @click="fileInput?.click()"
        >
          上传图片
        </v-btn>
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          multiple
          class="d-none"
          @change="onFilesSelected"
        />
      </div>
    </div>

    <v-divider />

    <v-alert
      v-if="configLoaded && !configured"
      type="info"
      variant="tonal"
      density="compact"
      class="my-4"
    >
      <div class="d-flex align-center justify-space-between flex-wrap ga-2">
        <span>尚未完成 OSS 图床配置，完成配置后即可上传图片。</span>
        <v-btn
          size="small"
          variant="tonal"
          color="primary"
          :to="{ path: '/admin', query: { tab: 'image-bed' } }"
        >
          前往配置
        </v-btn>
      </div>
    </v-alert>

    <!-- 批量选择操作条 -->
    <template v-if="selectMode">
      <div class="d-flex align-center flex-wrap ga-2 py-2">
        <span class="text-body-2">已选 {{ selectedIds.length }} 张</span>
        <v-btn size="small" variant="text" @click="selectAllOnPage">全选本页</v-btn>
        <v-spacer />
        <v-btn
          size="small"
          variant="tonal"
          color="error"
          prepend-icon="mdi-delete-outline"
          :disabled="!selectedIds.length"
          :loading="batchDeleting"
          @click="askBatchDelete"
        >
          删除所选
        </v-btn>
      </div>
      <v-divider />
    </template>

    <v-progress-linear v-if="loading" indeterminate class="mt-1" />

    <div v-else-if="items.length" class="image-grid mt-4">
      <div
        v-for="item in items"
        :key="item.id"
        class="image-cell"
        :class="{ 'image-cell--selected': selectedIds.includes(item.id) }"
        @click="selectMode ? toggleSelect(item.id) : openPreview(item)"
      >
        <img
          class="image-thumb"
          :src="thumbUrl(item.url, 480)"
          :alt="item.filename"
          loading="lazy"
        />

        <div v-if="selectMode" class="select-indicator">
          <v-icon
            size="22"
            :color="selectedIds.includes(item.id) ? 'primary' : 'white'"
          >
            {{ selectedIds.includes(item.id) ? 'mdi-check-circle' : 'mdi-circle-outline' }}
          </v-icon>
        </div>

        <div v-else class="image-overlay">
          <div class="image-overlay-name text-caption">{{ item.filename }}</div>
          <div class="image-overlay-actions">
            <v-tooltip text="复制 URL" location="top">
              <template #activator="{ props: tip }">
                <v-btn
                  v-bind="tip"
                  icon="mdi-content-copy"
                  size="x-small"
                  variant="text"
                  color="white"
                  @click.stop="copyText(item.url, 'URL 已复制')"
                />
              </template>
            </v-tooltip>
            <v-tooltip text="复制 Markdown" location="top">
              <template #activator="{ props: tip }">
                <v-btn
                  v-bind="tip"
                  icon="mdi-language-markdown-outline"
                  size="x-small"
                  variant="text"
                  color="white"
                  @click.stop="copyText(`![${item.filename}](${item.url})`, 'Markdown 已复制')"
                />
              </template>
            </v-tooltip>
            <v-tooltip text="删除" location="top">
              <template #activator="{ props: tip }">
                <v-btn
                  v-bind="tip"
                  icon="mdi-delete-outline"
                  size="x-small"
                  variant="text"
                  color="white"
                  @click.stop="askDelete(item)"
                />
              </template>
            </v-tooltip>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="text-center text-medium-emphasis py-12 text-body-2">
      {{ (search ?? '').trim() ? '没有匹配的图片' : '暂无图片，拖拽或粘贴图片到此处即可上传' }}
    </div>

    <div v-if="totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" @update:model-value="load" />
    </div>

    <!-- 大图预览 -->
    <v-dialog v-model="previewDialog" max-width="1080">
      <v-card v-if="preview">
        <div class="preview-stage">
          <img class="preview-image" :src="preview.url" :alt="preview.filename" />
        </div>
        <v-divider />
        <v-card-text>
          <div class="d-flex align-center flex-wrap ga-3">
            <div>
              <div class="text-subtitle-2">{{ preview.filename }}</div>
              <div class="d-flex flex-wrap ga-3 text-caption text-medium-emphasis mt-1">
                <span v-if="preview.width && preview.height">{{ preview.width }} × {{ preview.height }}</span>
                <span>{{ formatSize(preview.size) }}</span>
                <span>{{ formatDateTime(preview.createdAt) }}</span>
              </div>
            </div>
            <v-spacer />
            <v-btn
              variant="text"
              size="small"
              prepend-icon="mdi-content-copy"
              @click="copyText(preview.url, 'URL 已复制')"
            >
              复制 URL
            </v-btn>
            <v-btn
              variant="text"
              size="small"
              prepend-icon="mdi-language-markdown-outline"
              @click="copyText(`![${preview.filename}](${preview.url})`, 'Markdown 已复制')"
            >
              复制 Markdown
            </v-btn>
            <v-btn
              variant="text"
              size="small"
              color="error"
              prepend-icon="mdi-delete-outline"
              @click="askDelete(preview)"
            >
              删除
            </v-btn>
          </div>
          <div class="text-caption text-medium-emphasis mt-2 preview-url">{{ preview.url }}</div>
        </v-card-text>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { LIST_PAGE_SIZE } from '../composables/useClientPage'
import { confirmDialog } from '../composables/useConfirm'
import { uploadImage, type ImageItem } from '../imageUpload'
import {
  extractErrorMessage,
  formatDateTime,
  formatSize,
  thumbUrl,
} from '../lib/format'
import { api } from '../server'

const items = ref<ImageItem[]>([])
const search = ref('')
const page = ref(1)
const size = LIST_PAGE_SIZE
const total = ref(0)
const totalPages = ref(0)
const loading = ref(true)

const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const dragging = ref(false)

const configured = ref(false)
const configLoaded = ref(false)

const selectMode = ref(false)
const selectedIds = ref<string[]>([])
const batchDeleting = ref(false)

const previewDialog = ref(false)
const preview = ref<ImageItem | null>(null)

let searchTimer: ReturnType<typeof setTimeout> | undefined

async function load() {
  loading.value = true
  selectedIds.value = []
  try {
    const query: Record<string, string> = {
      page: String(page.value),
      size: String(size),
    }
    const keyword = (search.value ?? '').trim()
    if (keyword) query.search = keyword

    const res = await api.images.$get({ query })
    if (res.ok) {
      const data = await res.json()
      items.value = data.items as ImageItem[]
      total.value = data.total
      totalPages.value = Math.ceil(data.total / size)
      if (page.value > 1 && page.value > totalPages.value) {
        page.value = Math.max(1, totalPages.value)
        await load()
        return
      }
    } else {
      toast.error(await extractErrorMessage(res, '图片列表加载失败'))
    }
  } catch {
    toast.error('网络异常，图片列表加载失败')
  } finally {
    loading.value = false
  }
}

async function handleFiles(files: File[]) {
  if (!files.length || uploading.value) return
  if (!configured.value) {
    toast.error('请先在「后台设置 → 图床」完成 OSS 配置')
    return
  }

  uploading.value = true
  let ok = 0
  let lastError = ''
  for (const file of files) {
    const res = await uploadImage(file)
    if (res.ok) ok++
    else lastError = res.error
  }
  uploading.value = false

  if (ok === files.length) {
    toast.success(`已上传 ${ok} 张图片`)
  } else if (ok > 0) {
    toast.warning(`${ok}/${files.length} 张上传成功：${lastError}`)
  } else {
    toast.error(lastError || '上传失败')
    return
  }

  page.value = 1
  await load()
}

function onFilesSelected(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  handleFiles(files)
}

function onDragOver(e: DragEvent) {
  if (e.dataTransfer?.types.includes('Files')) dragging.value = true
}

function onDragLeave(e: DragEvent) {
  if (e.currentTarget === e.target) dragging.value = false
}

function onDrop(e: DragEvent) {
  dragging.value = false
  const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
    f.type.startsWith('image/'),
  )
  handleFiles(files)
}

function onPaste(e: ClipboardEvent) {
  const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
    f.type.startsWith('image/'),
  )
  if (files.length) handleFiles(files)
}

function toggleSelectMode() {
  selectMode.value = !selectMode.value
  selectedIds.value = []
}

function toggleSelect(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((item) => item !== id)
  } else {
    selectedIds.value = [...selectedIds.value, id]
  }
}

function selectAllOnPage() {
  selectedIds.value = items.value.map((i) => i.id)
}

function openPreview(item: ImageItem) {
  preview.value = item
  previewDialog.value = true
}

async function copyText(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(message)
  } catch {
    toast.error('复制失败，请检查浏览器剪贴板权限')
  }
}

async function askDelete(item: ImageItem) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除图片「${item.filename}」？OSS 上的文件也会被删除。`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return
  try {
    const res = await api.images[':id'].$delete({ param: { id: item.id } })
    if (res.ok) {
      if (preview.value?.id === item.id) previewDialog.value = false
      toast.success('已删除')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '删除失败'))
    }
  } catch {
    toast.error('网络异常，删除失败')
  }
}

async function askBatchDelete() {
  if (!selectedIds.value.length) return
  const ok = await confirmDialog({
    title: '批量删除图片',
    message: `确认删除已选的 ${selectedIds.value.length} 张图片？OSS 上的对应文件也会一并删除。`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return

  batchDeleting.value = true
  try {
    const res = await api.images.batch.$delete({
      json: { ids: selectedIds.value },
    })
    if (res.ok) {
      toast.success('已批量删除')
      selectMode.value = false
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '批量删除失败'))
    }
  } catch {
    toast.error('网络异常，批量删除失败')
  } finally {
    batchDeleting.value = false
  }
}

async function loadConfig() {
  try {
    const res = await api.images.config.$get()
    if (res.ok) {
      const c = await res.json()
      configured.value = Boolean(c.region && c.bucket && c.accessKeyId && c.accessKeySecret)
    }
  } finally {
    configLoaded.value = true
  }
}

watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    load()
  }, 260)
})

onMounted(() => {
  loadConfig()
  load()
  window.addEventListener('paste', onPaste)
})

onUnmounted(() => {
  clearTimeout(searchTimer)
  window.removeEventListener('paste', onPaste)
})
</script>

<style scoped>
.search-input {
  width: 220px;
}

.drop-active {
  outline: 2px dashed rgb(var(--v-theme-primary));
  outline-offset: -8px;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.image-cell {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.03);
  border-right: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.image-cell--selected {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}

.select-indicator {
  position: absolute;
  top: 8px;
  right: 8px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 50%;
  display: flex;
}

.image-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.image-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 6px 8px;
  background: linear-gradient(rgba(0, 0, 0, 0.5), transparent 40%, transparent 60%, rgba(0, 0, 0, 0.55));
  opacity: 0;
  transition: opacity 0.15s;
}

.image-cell:hover .image-overlay {
  opacity: 1;
}

.image-overlay-name {
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.image-overlay-actions {
  align-self: flex-end;
  display: flex;
}

.preview-stage {
  display: flex;
  justify-content: center;
  background: rgba(var(--v-theme-on-surface), 0.05);
}

.preview-image {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
}

.preview-url {
  word-break: break-all;
}

@media (max-width: 768px) {
  .search-input {
    width: 100%;
  }
}
</style>
