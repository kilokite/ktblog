<template>
  <v-dialog
    :model-value="modelValue"
    max-width="760"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card title="选择图片">
      <v-card-text>
        <div class="d-flex align-center ga-2 mb-3">
          <v-text-field
            v-model="search"
            placeholder="按文件名搜索…"
            prepend-inner-icon="mdi-magnify"
            density="compact"
            hide-details
            clearable
          />
          <v-btn
            color="primary"
            variant="tonal"
            prepend-icon="mdi-upload"
            :loading="uploading"
            @click="fileInput?.click()"
          >
            上传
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

        <v-divider class="mb-3" />

        <v-progress-linear v-if="loading" indeterminate />

        <div
          v-else
          class="image-scroll"
          :class="{ 'image-scroll--drag': dragging }"
          @dragover.prevent="dragging = true"
          @dragleave.prevent="dragging = false"
          @drop.prevent="onDrop"
        >
          <div v-if="items.length" class="image-grid">
            <button
              v-for="item in items"
              :key="item.id"
              type="button"
              class="image-cell"
              :title="item.filename"
              @click="select(item)"
            >
              <img
                class="image-thumb"
                :src="thumbUrl(item.url, 320)"
                :alt="item.filename"
                loading="lazy"
              />
              <span class="image-caption">{{ item.filename }}</span>
            </button>
          </div>
          <div v-else class="text-center text-medium-emphasis py-10 text-body-2">
            {{ (search ?? '').trim() ? '没有匹配的图片' : '暂无图片，点击右上角上传或直接拖入图片' }}
          </div>
        </div>

        <div v-if="totalPages > 1" class="d-flex justify-center mt-3">
          <v-pagination v-model="page" :length="totalPages" density="compact" @update:model-value="load" />
        </div>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <span class="text-caption text-medium-emphasis ml-2">支持直接拖拽图片到此区域上传</span>
        <v-spacer />
        <v-btn variant="text" @click="emit('update:modelValue', false)">取消</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { LIST_PAGE_SIZE } from '../../composables/useClientPage'
import { uploadImage, type ImageItem } from '../../imageUpload'
import { thumbUrl } from '../../lib/format'
import { api } from '../../server'

export type { ImageItem }

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  select: [image: ImageItem]
}>()

const items = ref<ImageItem[]>([])
const search = ref('')
const page = ref(1)
const size = LIST_PAGE_SIZE
const totalPages = ref(0)
const loading = ref(false)
const dragging = ref(false)

const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
let searchTimer: ReturnType<typeof setTimeout> | undefined
let suppressSearchWatch = false

async function handleFiles(files: File[]) {
  if (!files.length || uploading.value) return
  uploading.value = true
  const uploaded: ImageItem[] = []
  let lastError = ''

  for (const file of files) {
    const result = await uploadImage(file)
    if (result.ok) {
      items.value.unshift(result.item)
      uploaded.push(result.item)
    } else {
      lastError = result.error
    }
  }
  uploading.value = false

  if (files.length === 1 && uploaded.length === 1) {
    select(uploaded[0]!)
    return
  }
  if (!uploaded.length) {
    toast.error(lastError || '图片上传失败')
    return
  }
  if (uploaded.length === files.length) {
    toast.success(`已上传 ${uploaded.length} 张图片`)
  } else {
    toast.warning(`${uploaded.length}/${files.length} 张上传成功：${lastError}`)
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

function onDrop(e: DragEvent) {
  dragging.value = false
  const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
    f.type.startsWith('image/'),
  )
  handleFiles(files)
}

async function load() {
  loading.value = true
  try {
    const query: Record<string, string> = { page: String(page.value), size: String(size) }
    const keyword = (search.value ?? '').trim()
    if (keyword) query.search = keyword

    const res = await api.images.$get({ query })
    if (res.ok) {
      const data = await res.json()
      items.value = data.items as ImageItem[]
      totalPages.value = Math.ceil(data.total / size)
    }
  } catch {
    toast.error('图片列表加载失败')
  } finally {
    loading.value = false
  }
}

function select(item: ImageItem) {
  emit('select', item)
  emit('update:modelValue', false)
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      clearTimeout(searchTimer)
      suppressSearchWatch = true
      search.value = ''
      suppressSearchWatch = false
      page.value = 1
      load()
    }
  },
)

watch(search, () => {
  if (suppressSearchWatch || !props.modelValue) return
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    load()
  }, 260)
})

onUnmounted(() => clearTimeout(searchTimer))
</script>

<style scoped>
.image-scroll {
  max-height: 420px;
  overflow-y: auto;
  border-radius: 6px;
  transition: outline-color 0.15s;
}

.image-scroll--drag {
  outline: 2px dashed rgb(var(--v-theme-primary));
  outline-offset: 2px;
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
  background: rgba(var(--v-theme-on-surface), 0.03);
  border: 0;
  padding: 0;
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

.image-caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 4px 6px;
  font-size: 11px;
  color: #fff;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.72));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  opacity: 0;
  transition: opacity 0.15s;
}

.image-cell:hover .image-caption {
  opacity: 1;
}
</style>
