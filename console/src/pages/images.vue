<template>
  <div class="pa-4">
    <v-btn
      class="upload-fab"
      color="primary"
      icon="mdi-upload"
      size="large"
      elevation="6"
      :loading="uploading"
      :disabled="!configured"
      @click="fileInput?.click()"
    />
    <input
      ref="fileInput"
      type="file"
      accept="image/*"
      multiple
      class="d-none"
      @change="onFilesSelected"
    />

    <v-alert
      v-if="configLoaded && !configured"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-4"
      text="尚未完成 OSS 配置，请先在「后台设置 → 图床」中填写并保存"
    />

    <v-progress-linear v-if="loading" indeterminate class="mb-2" />

    <div v-else class="image-grid">
      <div
        v-for="item in items"
        :key="item.id"
        class="image-cell"
        @click="openPreview(item)"
      >
        <img class="image-thumb" :src="thumbUrl(item.url)" :alt="item.filename" loading="lazy" />
        <div class="image-overlay">
          <div class="image-overlay-name text-caption">{{ item.filename }}</div>
          <div class="image-overlay-actions">
            <v-btn
              icon="mdi-content-copy"
              size="x-small"
              variant="text"
              color="white"
              @click.stop="copyUrl(item)"
            />
            <v-btn
              icon="mdi-delete-outline"
              size="x-small"
              variant="text"
              color="white"
              @click.stop="askDelete(item)"
            />
          </div>
        </div>
      </div>
    </div>
    <div v-if="!loading && !items.length" class="text-center text-medium-emphasis py-8">
      暂无图片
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
        <v-card-text>
          <div class="d-flex align-center flex-wrap ga-4">
            <div>
              <div class="text-subtitle-2">{{ preview.filename }}</div>
              <div class="text-caption text-medium-emphasis">
                {{ preview.width && preview.height ? `${preview.width} × ${preview.height} · ` : '' }}
                {{ formatSize(preview.size) }} ·
                {{ new Date(preview.createdAt).toLocaleString() }}
              </div>
            </div>
            <v-spacer />
            <v-btn
              variant="text"
              size="small"
              prepend-icon="mdi-content-copy"
              @click="copyUrl(preview)"
            >
              复制 URL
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
import { ref, onMounted } from 'vue'
import { toast } from 'vue-sonner'
import { LIST_PAGE_SIZE } from '../composables/useClientPage'
import { confirmDialog } from '../composables/useConfirm'
import { api } from '../server'
import { uploadImage, type ImageItem } from '../imageUpload'

const items = ref<ImageItem[]>([])
const page = ref(1)
const size = LIST_PAGE_SIZE
const totalPages = ref(0)
const loading = ref(true)

const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

const configured = ref(false)
const configLoaded = ref(false)

const previewDialog = ref(false)
const preview = ref<ImageItem | null>(null)

async function load() {
  loading.value = true
  const res = await api.images.$get({
    query: { page: String(page.value), size: String(size) },
  })
  if (res.ok) {
    const data = await res.json()
    items.value = data.items as ImageItem[]
    totalPages.value = Math.ceil(data.total / size)
    if (page.value > 1 && page.value > totalPages.value) {
      page.value = Math.max(1, totalPages.value)
      await load()
      return
    }
  }
  loading.value = false
}

async function onFilesSelected(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) return

  uploading.value = true
  let ok = 0
  for (const file of files) {
    const created = await uploadImage(file)
    if (created) ok++
  }
  uploading.value = false
  if (ok === files.length) toast.success(`已上传 ${ok} 张图片`)
  else toast.warning(`${ok}/${files.length} 张上传成功`)
  page.value = 1
  await load()
}

function openPreview(item: ImageItem) {
  preview.value = item
  previewDialog.value = true
}

async function copyUrl(item: ImageItem) {
  await navigator.clipboard.writeText(item.url)
  toast.success('URL 已复制')
}

/** 确认后删除图片及其 OSS 文件 */
async function askDelete(item: ImageItem) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除图片「${item.filename}」？OSS 上的文件也会被删除。`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return
  const res = await api.images[':id'].$delete({ param: { id: item.id } })
  if (res.ok) {
    if (preview.value?.id === item.id) previewDialog.value = false
    toast.success('已删除')
    await load()
  } else {
    toast.error('删除失败')
  }
}

/** 仅用于判断 OSS 是否已配置完整，配置编辑在「后台设置 → 图床」 */
async function loadConfig() {
  const res = await api.images.config.$get()
  if (res.ok) {
    const c = await res.json()
    configured.value = Boolean(c.region && c.bucket && c.accessKeyId && c.accessKeySecret)
  }
  configLoaded.value = true
}

/**
 * 为列表展示拼接 OSS 图片处理参数，生成缩略图 URL。
 * @param url 原图对外访问地址
 * @returns 带 resize/format 参数的缩略图地址
 */
function thumbUrl(url: string): string {
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}x-oss-process=image/resize,m_fill,w_480,h_480/format,webp`
}

/**
 * 把字节数格式化为可读大小。
 * @param bytes 字节数
 * @returns 形如 1.2 MB 的字符串
 */
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

onMounted(() => {
  loadConfig()
  load()
})
</script>

<style scoped>
.upload-fab {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 5;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.image-cell {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.04);
  border-right: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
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
  padding: 4px 6px;
  background: linear-gradient(rgba(0, 0, 0, 0.45), transparent 40%, transparent 60%, rgba(0, 0, 0, 0.45));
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
}

.preview-stage {
  display: flex;
  justify-content: center;
  background: rgba(0, 0, 0, 0.06);
}

.preview-image {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
}

.preview-url {
  word-break: break-all;
}
</style>
