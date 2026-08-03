<template>
  <v-dialog :model-value="modelValue" max-width="720" @update:model-value="emit('update:modelValue', $event)">
    <v-card title="选择图片">
      <v-card-text>
        <v-infinite-scroll
          :key="reloadKey"
          class="image-scroll"
          empty-text="没有更多图片了"
          @load="onLoad"
        >
          <div class="image-grid">
            <button
              v-for="item in items"
              :key="item.id"
              type="button"
              class="image-cell"
              :title="item.filename"
              @click="select(item)"
            >
              <img class="image-thumb" :src="thumbUrl(item.url)" :alt="item.filename" loading="lazy" />
            </button>
          </div>
          <template #empty>
            <div v-if="!items.length" class="text-center text-medium-emphasis py-8">
              暂无图片，可点击左下角「上传图片」按钮上传
            </div>
            <div v-else class="text-center text-caption text-medium-emphasis py-4">
              没有更多图片了
            </div>
          </template>
        </v-infinite-scroll>
      </v-card-text>

      <v-card-actions>
        <v-btn
          prepend-icon="mdi-upload"
          :loading="uploading"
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
        <v-spacer />
        <v-btn @click="emit('update:modelValue', false)">取消</v-btn>
      </v-card-actions>
    </v-card>

    <v-snackbar v-model="snackbar" :color="snackbarColor" timeout="3000">
      {{ snackbarText }}
    </v-snackbar>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { api } from '../../server'
import { uploadImage, type ImageItem } from '../../imageUpload'

export type { ImageItem }

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  select: [image: ImageItem]
}>()

const items = ref<ImageItem[]>([])
const cursor = ref<string | null>(null)
/** 每次打开弹窗时自增，强制重建 v-infinite-scroll 以重新拉取列表 */
const reloadKey = ref(0)

const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

const snackbar = ref(false)
const snackbarText = ref('')
const snackbarColor = ref('success')

function notify(text: string, color = 'success') {
  snackbarText.value = text
  snackbarColor.value = color
  snackbar.value = true
}

async function onFilesSelected(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) return

  uploading.value = true
  const uploaded: ImageItem[] = []
  for (const file of files) {
    const created = await uploadImage(file)
    if (created) {
      items.value.unshift(created)
      uploaded.push(created)
    }
  }
  uploading.value = false

  // 只上传一张且成功时视为“选中它”，直接完成选择
  if (files.length === 1 && uploaded.length === 1) {
    select(uploaded[0])
    return
  }
  if (uploaded.length === files.length) notify(`已上传 ${uploaded.length} 张图片`)
  else notify(`${uploaded.length}/${files.length} 张上传成功`, 'warning')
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
 * 为列表展示拼接 OSS 图片处理参数，生成缩略图 URL。
 * @param url 原图对外访问地址
 * @returns 带 resize/format 参数的缩略图地址
 */
function thumbUrl(url: string): string {
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}x-oss-process=image/resize,m_fill,w_320,h_320/format,webp`
}

function select(item: ImageItem) {
  emit('select', item)
  emit('update:modelValue', false)
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      items.value = []
      cursor.value = null
      reloadKey.value++
    }
  },
)
</script>

<style scoped>
.image-scroll {
  max-height: 420px;
  overflow-y: auto;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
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

.image-cell:hover .image-thumb {
  transform: scale(1.05);
}

.image-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.15s;
}
</style>
