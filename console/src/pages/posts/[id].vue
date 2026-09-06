<template>
  <div class="editor-page">
    <!-- 顶栏：仿 Gutenberg，左侧返回与状态，右侧保存与设置开关 -->
    <div class="editor-topbar">
      <v-btn icon="mdi-arrow-left" variant="text" density="comfortable" @click="$router.push('/posts')" />
      <div class="topbar-info">
        <span class="topbar-title">{{ isNew ? '新建文章' : '编辑文章' }}</span>
        <v-chip
          :color="form.published ? 'success' : 'default'"
          size="x-small"
          variant="tonal"
          label
        >
          {{ form.published ? '已发布' : '草稿' }}
        </v-chip>
      </div>

      <v-spacer />

      <v-btn
        color="primary"
        variant="flat"
        size="small"
        :loading="saving"
        @click="save"
      >
        {{ saveLabel }}
      </v-btn>
      <v-btn
        icon="mdi-dock-right"
        variant="text"
        density="comfortable"
        :color="sidebarOpen ? 'primary' : undefined"
        @click="sidebarOpen = !sidebarOpen"
      />
    </div>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate />

    <div v-else class="editor-body">
      <!-- 画布：居中内容列 -->
      <div class="editor-canvas">
        <div class="canvas-inner">
          <v-text-field
            v-model="form.title"
            placeholder="添加标题"
            variant="plain"
            hide-details
            class="editor-title"
            @update:model-value="onTitleChange"
          />

          <div class="slug-row">
            <template v-if="!slugEditing">
              <span
                class="text-caption text-medium-emphasis slug-display"
                @click="slugEditing = true"
              >
                /{{ form.slug || '...' }}
                <v-icon size="12" class="ml-1">mdi-pencil-outline</v-icon>
              </span>
            </template>
            <v-text-field
              v-else
              v-model="form.slug"
              variant="underlined"
              density="compact"
              hide-details
              prefix="/"
              placeholder="post-slug"
              class="slug-input"
              autofocus
              @blur="onSlugBlur"
              @keydown.enter="onSlugBlur"
            />
          </div>

          <MdEditor
            ref="editorRef"
            v-model="form.content"
            language="zh-CN"
            :theme="editorTheme"
            :preview-theme="editorTheme"
            :code-theme="editorTheme === 'dark' ? 'atom' : 'github'"
            :toolbars="toolbars"
            placeholder="开始写作..."
            class="md-editor-host"
            @onUploadImg="onUploadImg"
            @onSave="save"
          >
            <template #defToolbars>
              <NormalToolbar title="图库" @onClick="openGallery">
                <template #trigger>
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M22 16V4c0-1.1-.9-2-2-2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2m-11-4 2.03 2.71L16 11l4 5H8zM2 6v14c0 1.1.9 2 2 2h14v-2H4V6z"
                    />
                  </svg>
                </template>
              </NormalToolbar>
            </template>
          </MdEditor>
        </div>
      </div>

      <!-- 设置面板：分割线分区的手风琴 -->
      <transition name="panel-slide">
        <aside v-if="sidebarOpen" class="settings-panel">
          <div class="panel-head">
            <span class="text-subtitle-2">文章设置</span>
            <v-btn
              icon="mdi-close"
              variant="text"
              size="x-small"
              class="panel-close"
              @click="sidebarOpen = false"
            />
          </div>

          <v-divider />

          <v-expansion-panels
            v-model="openSections"
            multiple
            flat
            variant="accordion"
            class="panel-sections"
          >
            <v-expansion-panel value="status">
              <v-expansion-panel-title class="section-title">状态与可见性</v-expansion-panel-title>
              <v-expansion-panel-text>
                <div class="d-flex align-center">
                  <span class="text-body-2 text-medium-emphasis">发布</span>
                  <v-spacer />
                  <v-switch
                    v-model="form.published"
                    color="primary"
                    hide-details
                    density="compact"
                    class="flex-grow-0"
                  />
                </div>
              </v-expansion-panel-text>
            </v-expansion-panel>

            <v-expansion-panel value="summary">
              <v-expansion-panel-title class="section-title">摘要</v-expansion-panel-title>
              <v-expansion-panel-text>
                <v-textarea
                  v-model="form.summary"
                  placeholder="简短描述..."
                  variant="outlined"
                  density="compact"
                  rows="3"
                  hide-details
                />
              </v-expansion-panel-text>
            </v-expansion-panel>

            <v-expansion-panel value="taxonomy">
              <v-expansion-panel-title class="section-title">分类 &amp; 标签</v-expansion-panel-title>
              <v-expansion-panel-text>
                <v-select
                  v-model="form.categoryId"
                  :items="categories"
                  item-title="name"
                  item-value="id"
                  label="分类"
                  clearable
                  hide-details
                  density="compact"
                />
                <v-autocomplete
                  v-model="form.tagIds"
                  :items="tags"
                  item-title="name"
                  item-value="id"
                  label="标签"
                  multiple
                  chips
                  closable-chips
                  hide-details
                  density="compact"
                  class="mt-3"
                />
              </v-expansion-panel-text>
            </v-expansion-panel>

            <v-expansion-panel value="cover">
              <v-expansion-panel-title class="section-title">封面图</v-expansion-panel-title>
              <v-expansion-panel-text>
                <IconImageField
                  v-model="form.coverUrl"
                  label="图片 URL"
                  hide-details
                  density="compact"
                />
                <v-img
                  v-if="coverPreviewUrl"
                  :src="coverPreviewUrl"
                  class="mt-2 rounded"
                  max-height="140"
                  cover
                />
              </v-expansion-panel-text>
            </v-expansion-panel>

            <v-expansion-panel value="series">
              <v-expansion-panel-title class="section-title">系列</v-expansion-panel-title>
              <v-expansion-panel-text>
                <v-select
                  v-model="form.seriesId"
                  :items="seriesList"
                  item-title="title"
                  item-value="id"
                  label="所属系列"
                  clearable
                  hide-details
                  density="compact"
                />
                <v-text-field
                  v-if="form.seriesId"
                  v-model.number="form.seriesOrder"
                  label="系列内排序"
                  type="number"
                  hide-details
                  density="compact"
                  class="mt-3"
                />
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>
        </aside>
      </transition>
    </div>

    <v-dialog
      :model-value="pasteDialog"
      max-width="640"
      :persistent="pasteUploading"
      @update:model-value="onPasteDialogChange"
    >
      <v-card title="上传图片">
        <v-card-text>
          <div class="paste-preview-grid" :class="{ 'paste-preview-grid--single': pastePreviews.length === 1 }">
            <figure v-for="item in pastePreviews" :key="item.url" class="paste-preview-item">
              <img :src="item.url" :alt="item.file.name" />
              <figcaption class="text-caption text-medium-emphasis">{{ item.file.name }}</figcaption>
            </figure>
          </div>
        </v-card-text>
          <v-card-actions>
            <v-btn
              variant="text"
              prepend-icon="mdi-image-multiple-outline"
              :disabled="pasteUploading"
              @click="openGallery"
            >
              从图库选择
            </v-btn>
            <v-spacer />
            <v-btn variant="text" :disabled="pasteUploading" @click="onPasteDialogChange(false)">取消</v-btn>
            <v-btn color="primary" :loading="pasteUploading" @click="confirmPasteUpload">上传</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>

      <ImageSelector v-model="galleryOpen" @select="onGallerySelect" />
    </div>
  </template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { useTheme } from 'vuetify'
import { MdEditor, NormalToolbar, type ExposeParam, type ToolbarNames } from 'md-editor-v3'
import 'md-editor-v3/lib/style.css'
import IconImageField from '../../components/form/IconImageField.vue'
import ImageSelector, { type ImageItem } from '../../components/selector/ImageSelector.vue'
import { confirmDialog } from '../../composables/useConfirm'
import { uploadImage } from '../../imageUpload'
import { api, resolveAssetUrl } from '../../server'

type TaxonomyItem = { id: string; name: string; slug: string }
type SeriesItem = { id: string; title: string; slug: string }

const route = useRoute()
const router = useRouter()
const theme = useTheme()

const id = computed(() => route.params.id as string)
const isNew = computed(() => id.value === 'new')
const editorTheme = computed(() => (theme.global.current.value.dark ? 'dark' : 'light'))
const saveLabel = computed(() => {
  if (isNew.value) return form.value.published ? '发布' : '保存草稿'
  return '更新'
})

const toolbars: ToolbarNames[] = [
  'bold',
  'underline',
  'italic',
  '-',
  'title',
  'strikeThrough',
  'quote',
  'unorderedList',
  'orderedList',
  'task',
  '-',
  'codeRow',
  'code',
  'link',
  'image',
  0,
  'table',
  '-',
  'revoke',
  'next',
  '=',
  'preview',
  'fullscreen',
]

const loading = ref(false)
const saving = ref(false)
const slugEditing = ref(false)
const slugManual = ref(false)
const sidebarOpen = ref(window.innerWidth >= 1200)
const openSections = ref(['status', 'taxonomy'])

const categories = ref<TaxonomyItem[]>([])
const tags = ref<TaxonomyItem[]>([])
const seriesList = ref<SeriesItem[]>([])

const form = ref({
  title: '',
  slug: '',
  content: '',
  summary: '',
  coverUrl: '',
  categoryId: null as string | null,
  tagIds: [] as string[],
  seriesId: null as string | null,
  seriesOrder: undefined as number | undefined,
  published: false,
})

const coverPreviewUrl = computed(() => resolveAssetUrl(form.value.coverUrl))

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/[^\w\u4e00-\u9fff-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

let slugTimer: ReturnType<typeof setTimeout> | undefined
function onTitleChange() {
  if (slugManual.value) return
  clearTimeout(slugTimer)
  slugTimer = setTimeout(() => {
    form.value.slug = toSlug(form.value.title)
  }, 500)
}

function onSlugBlur() {
  slugEditing.value = false
  if (form.value.slug) slugManual.value = true
}

type EditorImgInsert = { url: string; alt: string; title: string }
type PastePreview = { file: File; url: string }

const editorRef = ref<ExposeParam>()
const pasteDialog = ref(false)
const pastePreviews = ref<PastePreview[]>([])
const pasteUploading = ref(false)
const galleryOpen = ref(false)
let pasteCallback: ((urls: EditorImgInsert[]) => void) | null = null

/** 释放预览用的本地 URL，并清空待上传状态 */
function clearPasteState() {
  for (const item of pastePreviews.value) URL.revokeObjectURL(item.url)
  pastePreviews.value = []
  pasteCallback = null
  pasteUploading.value = false
}

/**
 * 编辑器粘贴、拖入或工具栏选图时先弹出预览，确认后再上传并插入。
 * @param files 待上传的文件列表
 * @param callback 编辑器提供的插入回调，参数为图片 URL 列表
 */
function onUploadImg(files: File[], callback: (urls: EditorImgInsert[]) => void) {
  if (!files.length) return
  clearPasteState()
  pasteCallback = callback
  pastePreviews.value = files.map((file) => ({ file, url: URL.createObjectURL(file) }))
  pasteDialog.value = true
}

function onPasteDialogChange(open: boolean) {
  if (open || pasteUploading.value) return
  pasteDialog.value = false
  galleryOpen.value = false
  clearPasteState()
}

function openGallery() {
  galleryOpen.value = true
}

/**
 * 把图片写入编辑器：粘贴流程用编辑器回调，工具栏图库用 insert。
 * @param items 待插入的图片
 */
function insertEditorImages(items: EditorImgInsert[]) {
  const callback = pasteCallback
  pasteDialog.value = false
  galleryOpen.value = false
  clearPasteState()
  if (callback) {
    callback(items)
    return
  }
  const markdown = items.map((item) => `![${item.alt}](${item.url})`).join('\n')
  editorRef.value?.insert(() => ({
    targetValue: markdown,
    select: false,
  }))
}

function onGallerySelect(image: ImageItem) {
  const url = resolveAssetUrl(image.url) ?? image.url
  insertEditorImages([{ url, alt: image.filename, title: image.filename }])
}

/** 确认上传：全部失败时保留弹窗；有成功项则关闭并插入 Markdown */
async function confirmPasteUpload() {
  if (pasteUploading.value || !pastePreviews.value.length) return
  pasteUploading.value = true
  const results: EditorImgInsert[] = []
  for (const item of pastePreviews.value) {
    const uploaded = await uploadImage(item.file)
    if (!uploaded) {
      toast.error(`「${item.file.name}」上传失败`)
      continue
    }
    const url = resolveAssetUrl(uploaded.url) ?? uploaded.url
    results.push({ url, alt: item.file.name, title: item.file.name })
  }
  pasteUploading.value = false
  if (!results.length) {
    toast.error('上传失败')
    return
  }
  insertEditorImages(results)
}

async function loadTaxonomies() {
  const [catRes, tagRes, seriesRes] = await Promise.all([
    api.categories.$get(),
    api.tags.$get(),
    api.series.$get(),
  ])
  if (catRes.ok) categories.value = await catRes.json() as TaxonomyItem[]
  if (tagRes.ok) tags.value = await tagRes.json() as TaxonomyItem[]
  if (seriesRes.ok) seriesList.value = await seriesRes.json() as SeriesItem[]
}

onMounted(async () => {
  const taxonomyPromise = loadTaxonomies()

  if (!isNew.value) {
    loading.value = true
    const res = await api.posts.manage[':id'].$get({ param: { id: id.value } })
    if (!res.ok) {
      router.push('/posts')
      return
    }
    const post = await res.json()
    form.value = {
      title: post.title,
      slug: post.slug,
      content: post.content,
      summary: post.summary ?? '',
      coverUrl: post.coverUrl ?? '',
      categoryId: post.categoryId ?? null,
      tagIds: post.tags?.map((t: { tag: { id: string } }) => t.tag.id) ?? [],
      seriesId: post.seriesId ?? null,
      seriesOrder: post.seriesOrder ?? undefined,
      published: post.published,
    }
    slugManual.value = true
  }

  await taxonomyPromise
  loading.value = false
})

onUnmounted(() => {
  clearTimeout(slugTimer)
  clearPasteState()
})

async function save() {
  if (saving.value) return

  if (!form.value.published) {
    const publish = await confirmDialog({
      title: '是否发布',
      message: '要将这篇文章发布到前台吗？选择「仅保存草稿」则不会对外可见。',
      confirmText: '发布',
      cancelText: '仅保存草稿',
    })
    if (publish) form.value.published = true
  }

  saving.value = true
  const body = {
    title: form.value.title,
    slug: form.value.slug,
    content: form.value.content,
    summary: form.value.summary || undefined,
    coverUrl: form.value.coverUrl || undefined,
    categoryId: form.value.categoryId,
    seriesId: form.value.seriesId,
    seriesOrder: form.value.seriesId ? form.value.seriesOrder : null,
    published: form.value.published,
    tagIds: form.value.tagIds,
  }

  let ok: boolean
  if (isNew.value) {
    const res = await api.posts.$post({ json: body })
    ok = res.ok
  } else {
    const res = await api.posts[':id'].$put({ param: { id: id.value }, json: body })
    ok = res.ok
  }

  saving.value = false
  if (ok) {
    toast.success(isNew.value ? (form.value.published ? '文章已发布' : '草稿已保存') : '文章已更新')
    router.push('/posts')
  } else {
    toast.error('保存失败')
  }
}
</script>

<style scoped>
.editor-page {
  display: flex;
  flex-direction: column;
  /* 抵消外层 .main 的 10px 内边距，占满可视区域 */
  margin: -10px;
  height: calc(100vh - var(--v-layout-top, 64px));
  overflow: hidden;
}

/* ---- 顶栏 ---- */
.editor-topbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: rgb(var(--v-theme-background));
}

.topbar-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.topbar-title {
  font-size: 0.95rem;
  font-weight: 500;
  white-space: nowrap;
}

/* ---- 主体 ---- */
.editor-body {
  display: flex;
  flex: 1;
  align-items: stretch;
  min-height: 0;
}

.editor-canvas {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 12px 16px 16px;
}

.canvas-inner {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  width: 100%;
}

/* 大标题：仿 Gutenberg 的无边框输入；v-input 默认 flex:1 会抢高度，必须锁死 */
.editor-title {
  flex: 0 0 auto;
}

.editor-title :deep(input) {
  font-size: 2.1rem;
  font-weight: 600;
  line-height: 1.3;
  padding-top: 0;
}

.editor-title :deep(.v-field__input) {
  padding-top: 0;
  padding-bottom: 0;
}

.slug-row {
  flex: 0 0 auto;
  min-height: 28px;
  margin: 4px 0 20px;
}

.slug-display {
  cursor: pointer;
  user-select: none;
  display: inline-flex;
  align-items: center;
  border-radius: 4px;
  padding: 2px 6px;
  transition: background-color 0.15s;
}
.slug-display:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.08);
}

.slug-input {
  max-width: 320px;
}
.slug-input :deep(input) {
  font-size: 0.8rem;
}

.md-editor-host {
  flex: 1;
  min-height: 0;
  border-radius: 8px;
  overflow: hidden;
}

.md-editor-host :deep(.md-editor) {
  height: 100%;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}

.paste-preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 12px;
}

.paste-preview-grid--single {
  grid-template-columns: 1fr;
}

.paste-preview-item {
  margin: 0;
}

.paste-preview-item img {
  display: block;
  width: 100%;
  max-height: 360px;
  object-fit: contain;
  background: rgba(0, 0, 0, 0.06);
}

.paste-preview-item figcaption {
  margin-top: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---- 设置面板 ---- */
.settings-panel {
  width: 320px;
  flex-shrink: 0;
  border-left: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  overflow-y: auto;
  background: rgb(var(--v-theme-background));
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
}

.panel-sections {
  border-radius: 0;
}

.panel-sections :deep(.v-expansion-panel) {
  background: transparent;
  border-radius: 0;
}

.panel-sections :deep(.v-expansion-panel::after) {
  border-color: rgba(var(--v-theme-on-surface), 0.12);
}

.panel-sections :deep(.v-expansion-panel-title) {
  min-height: 46px;
  padding: 0 16px;
  font-size: 0.85rem;
  font-weight: 600;
}

.panel-sections :deep(.v-expansion-panel-text__wrapper) {
  padding: 4px 16px 16px;
}

/* 面板滑入滑出 */
.panel-slide-enter-active,
.panel-slide-leave-active {
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.panel-slide-enter-from,
.panel-slide-leave-to {
  transform: translateX(24px);
  opacity: 0;
}

/* ---- 响应式：窄屏时面板浮层显示 ---- */
@media (max-width: 1200px) {
  .settings-panel {
    position: fixed;
    top: var(--v-layout-top, 64px);
    right: 0;
    bottom: 0;
    z-index: 20;
    box-shadow: -8px 0 24px rgba(0, 0, 0, 0.12);
  }
}

@media (max-width: 640px) {
  .editor-canvas {
    padding: 8px 12px 12px;
  }

  .editor-title :deep(input) {
    font-size: 1.6rem;
  }

  .settings-panel {
    width: min(320px, 90vw);
  }
}
</style>
