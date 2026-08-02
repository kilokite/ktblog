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

    <v-infinite-scroll empty-text="没有更多图片了" @load="onLoad">
      <div class="image-grid">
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
      <template #empty>
        <div v-if="!items.length" class="text-center text-medium-emphasis py-8">
          暂无图片
        </div>
        <div v-else class="text-center text-caption text-medium-emphasis py-4">
          没有更多图片了
        </div>
      </template>
    </v-infinite-scroll>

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

    <v-dialog v-model="deleteDialog" max-width="420">
      <v-card title="确认删除">
        <v-card-text>
          确认删除图片「{{ pendingDelete?.filename }}」？OSS 上的文件也会被删除。
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteDialog = false">取消</v-btn>
          <v-btn color="error" :loading="deleting" @click="confirmDelete">删除</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar v-model="snackbar" :color="snackbarColor" timeout="3000">
      {{ snackbarText }}
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { api } from '../server'

interface ImageItem {
  id: string
  key: string
  filename: string
  mimeType: string
  size: number
  width: number | null
  height: number | null
  createdAt: string
  url: string
}

const items = ref<ImageItem[]>([])
const cursor = ref<string | null>(null)

const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

const configured = ref(false)
const configLoaded = ref(false)

const previewDialog = ref(false)
const preview = ref<ImageItem | null>(null)

const deleteDialog = ref(false)
const pendingDelete = ref<ImageItem | null>(null)
const deleting = ref(false)

const snackbar = ref(false)
const snackbarText = ref('')
const snackbarColor = ref('success')

function notify(text: string, color = 'success') {
  snackbarText.value = text
  snackbarColor.value = color
  snackbar.value = true
}

/** v-infinite-scroll 的加载回调：按游标取下一页，到底后标记 empty */
async function onLoad({ done }: { done: (status: 'ok' | 'empty' | 'error') => void }) {
  const res = await api.images.$get({
    query: { cursor: cursor.value ?? undefined, limit: '30' },
  })
  if (!res.ok) {
    done('error')
    return
  }
  const data = await res.json()
  items.value.push(...(data.items as ImageItem[]))
  cursor.value = data.nextCursor
  done(data.nextCursor ? 'ok' : 'empty')
}

/**
 * 读取图片文件的像素尺寸。
 * @param file 图片文件
 * @returns 宽高，SVG 等无法解析时返回 null
 */
function measureImage(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img.naturalWidth ? { width: img.naturalWidth, height: img.naturalHeight } : null)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.src = url
  })
}

/**
 * 上传单个文件：向后端取签名 URL → 直传 OSS → 回后端登记记录。
 * @returns 登记成功的图片记录，任一步失败返回 null
 */
async function uploadOne(file: File): Promise<ImageItem | null> {
  const presignRes = await api.images.presign.$post({
    json: { filename: file.name, mimeType: file.type },
  })
  if (!presignRes.ok) return null
  const { key, uploadUrl } = await presignRes.json()

  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!putRes.ok) return null

  const dims = await measureImage(file)
  const completeRes = await api.images.$post({
    json: {
      key,
      filename: file.name,
      mimeType: file.type,
      size: file.size,
      width: dims?.width ?? null,
      height: dims?.height ?? null,
    },
  })
  if (!completeRes.ok) return null
  return (await completeRes.json()) as ImageItem
}

async function onFilesSelected(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) return

  uploading.value = true
  let ok = 0
  for (const file of files) {
    const created = await uploadOne(file)
    if (created) {
      items.value.unshift(created)
      ok++
    }
  }
  uploading.value = false
  if (ok === files.length) notify(`已上传 ${ok} 张图片`)
  else notify(`${ok}/${files.length} 张上传成功`, 'warning')
}

function openPreview(item: ImageItem) {
  preview.value = item
  previewDialog.value = true
}

async function copyUrl(item: ImageItem) {
  await navigator.clipboard.writeText(item.url)
  notify('URL 已复制')
}

/** 打开删除确认弹窗 */
function askDelete(item: ImageItem) {
  pendingDelete.value = item
  deleteDialog.value = true
}

/** 确认后执行删除 */
async function confirmDelete() {
  const item = pendingDelete.value
  if (!item) return
  deleting.value = true
  const res = await api.images[':id'].$delete({ param: { id: item.id } })
  deleting.value = false
  if (res.ok) {
    items.value = items.value.filter((i) => i.id !== item.id)
    if (preview.value?.id === item.id) previewDialog.value = false
    deleteDialog.value = false
    pendingDelete.value = null
    notify('已删除')
  } else {
    notify('删除失败', 'error')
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

onMounted(loadConfig)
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
