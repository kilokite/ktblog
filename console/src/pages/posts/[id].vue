<template>
  <div class="editor-page">
    <!-- 顶栏：返回、状态、实时保存提示与独立操作按钮 -->
    <div class="editor-topbar">
      <v-tooltip text="返回文章列表" location="bottom">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            icon="mdi-arrow-left"
            variant="text"
            density="comfortable"
            @click="router.push('/posts')"
          />
        </template>
      </v-tooltip>

      <div class="topbar-info">
        <v-chip
          :color="form.published ? 'success' : undefined"
          size="x-small"
          variant="tonal"
          label
        >
          {{ form.published ? '已发布' : '草稿' }}
        </v-chip>

        <span class="text-caption text-medium-emphasis d-none d-sm-inline save-status">
          <template v-if="saving">正在保存…</template>
          <template v-else-if="isDirty">
            <span class="dirty-dot" />有未保存更改
          </template>
          <template v-else-if="lastSavedAt">已保存 {{ lastSavedAt }}</template>
          <template v-else>{{ isNew ? '新文章' : '已同步' }}</template>
        </span>
      </div>

      <v-spacer />

      <v-tooltip v-if="!isNew && form.published && form.slug" text="在前台查看这篇文章" location="bottom">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            icon="mdi-open-in-new"
            variant="text"
            size="small"
            :href="frontUrl(`/posts/${form.slug}`)"
            target="_blank"
            rel="noopener noreferrer"
          />
        </template>
      </v-tooltip>

      <template v-if="!form.published">
        <v-tooltip text="快捷键 Ctrl+S" location="bottom">
          <template #activator="{ props: tip }">
            <v-btn
              v-bind="tip"
              variant="tonal"
              size="small"
              :loading="saving && saveAction === 'draft'"
              :disabled="saving || loading"
              @click="save(false)"
            >
              保存草稿
            </v-btn>
          </template>
        </v-tooltip>
        <v-btn
          color="primary"
          variant="flat"
          size="small"
          :loading="saving && saveAction === 'publish'"
          :disabled="saving || loading"
          @click="save(true)"
        >
          发布
        </v-btn>
      </template>

      <template v-else>
        <v-btn
          variant="text"
          size="small"
          :disabled="saving || loading"
          @click="unpublish"
        >
          转为草稿
        </v-btn>
        <v-tooltip text="快捷键 Ctrl+S" location="bottom">
          <template #activator="{ props: tip }">
            <v-btn
              v-bind="tip"
              color="primary"
              variant="flat"
              size="small"
              :loading="saving"
              :disabled="saving || loading"
              @click="save(true)"
            >
              更新
            </v-btn>
          </template>
        </v-tooltip>
      </template>

      <v-tooltip :text="sidebarOpen ? '收起文章设置' : '展开文章设置'" location="bottom">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            icon="mdi-dock-right"
            variant="text"
            density="comfortable"
            :color="sidebarOpen ? 'primary' : undefined"
            @click="sidebarOpen = !sidebarOpen"
          />
        </template>
      </v-tooltip>
    </div>

    <v-divider />

    <!-- 本地自动草稿恢复提示 -->
    <v-alert
      v-if="recoverableDraft"
      type="info"
      variant="tonal"
      density="compact"
      class="rounded-0"
    >
      <div class="d-flex align-center justify-space-between flex-wrap ga-2">
        <span class="text-body-2">
          检测到 {{ formatRelativeTime(recoverableDraft.savedAt) }} 的本地未提交草稿，是否恢复？
        </span>
        <div class="d-flex ga-2">
          <v-btn size="x-small" variant="text" @click="discardRecovery">忽略</v-btn>
          <v-btn size="x-small" color="primary" variant="flat" @click="applyRecovery">恢复草稿</v-btn>
        </div>
      </div>
    </v-alert>

    <v-progress-linear v-if="loading" indeterminate />

    <div v-else class="editor-body">
      <!-- 画布 -->
      <div class="editor-canvas">
        <div class="canvas-inner">
          <v-text-field
            v-model="form.title"
            placeholder="输入文章标题…"
            variant="plain"
            hide-details
            class="editor-title"
            @update:model-value="onTitleChange"
          />

          <div class="slug-row">
            <template v-if="!slugEditing">
              <span
                class="text-caption text-medium-emphasis slug-display"
                title="点击修改文章 Slug"
                @click="slugEditing = true"
              >
                /posts/{{ form.slug || 'post-slug' }}
                <v-icon size="12" class="ml-1">mdi-pencil-outline</v-icon>
              </span>
            </template>
            <v-text-field
              v-else
              v-model="form.slug"
              variant="underlined"
              density="compact"
              hide-details
              prefix="/posts/"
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
            placeholder="开始写作…"
            class="md-editor-host"
            @onUploadImg="onUploadImg"
            @onSave="onEditorSave"
          >
            <template #defToolbars>
              <NormalToolbar title="从图库插入图片" @onClick="openGallery">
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

      <!-- 文章设置侧栏（分割线分区） -->
      <transition name="panel-slide">
        <aside v-if="sidebarOpen" class="settings-panel">
          <div class="panel-head">
            <span class="text-subtitle-2">文章设置</span>
            <v-btn
              icon="mdi-close"
              variant="text"
              size="x-small"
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
            <v-expansion-panel value="summary">
              <v-expansion-panel-title class="section-title">摘要</v-expansion-panel-title>
              <v-expansion-panel-text>
                <v-textarea
                  v-model="form.summary"
                  placeholder="展示在文章列表页的简短介绍（留空自动回退）…"
                  density="compact"
                  rows="3"
                  counter="512"
                  persistent-counter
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
                  max-height="148"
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
                  label="系列内排序（越小越靠前）"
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
      <v-card title="上传并插入图片">
        <v-card-text>
          <div class="paste-preview-grid" :class="{ 'paste-preview-grid--single': pastePreviews.length === 1 }">
            <figure v-for="item in pastePreviews" :key="item.url" class="paste-preview-item">
              <img :src="item.url" :alt="item.file.name" />
              <figcaption class="text-caption text-medium-emphasis">{{ item.file.name }}</figcaption>
            </figure>
          </div>
        </v-card-text>
        <v-divider />
        <v-card-actions>
          <v-btn
            variant="text"
            prepend-icon="mdi-image-multiple-outline"
            :disabled="pasteUploading"
            @click="openGallery"
          >
            改从图库选择
          </v-btn>
          <v-spacer />
          <v-btn variant="text" :disabled="pasteUploading" @click="onPasteDialogChange(false)">取消</v-btn>
          <v-btn color="primary" variant="flat" :loading="pasteUploading" @click="confirmPasteUpload">上传并插入</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <ImageSelector v-model="galleryOpen" @select="onGallerySelect" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { useTheme } from 'vuetify'
import { MdEditor, NormalToolbar, type ExposeParam, type ToolbarNames } from 'md-editor-v3'
import 'md-editor-v3/lib/style.css'
import IconImageField from '../../components/form/IconImageField.vue'
import ImageSelector, { type ImageItem } from '../../components/selector/ImageSelector.vue'
import { confirmDialog } from '../../composables/useConfirm'
import { useUnsavedGuard } from '../../composables/useUnsavedGuard'
import { uploadImage } from '../../imageUpload'
import { extractErrorMessage, formatRelativeTime, frontUrl, toSlug } from '../../lib/format'
import { api, resolveAssetUrl } from '../../server'

type TaxonomyItem = { id: string; name: string; slug: string }
type SeriesItem = { id: string; title: string; slug: string }

interface PostForm {
  title: string
  slug: string
  content: string
  summary: string
  coverUrl: string
  categoryId: string | null
  tagIds: string[]
  seriesId: string | null
  seriesOrder: number | undefined
  published: boolean
}

interface LocalDraftPayload {
  savedAt: string
  form: PostForm
}

const route = useRoute()
const router = useRouter()
const theme = useTheme()

const id = computed(() => route.params.id as string)
const isNew = computed(() => id.value === 'new')
const draftKey = computed(() => `ktblog_post_draft_${id.value}`)
const editorTheme = computed(() => (theme.global.current.value.dark ? 'dark' : 'light'))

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

function createEmptyForm(): PostForm {
  return {
    title: '',
    slug: '',
    content: '',
    summary: '',
    coverUrl: '',
    categoryId: null,
    tagIds: [],
    seriesId: null,
    seriesOrder: undefined,
    published: false,
  }
}

const loading = ref(false)
const saving = ref(false)
const saveAction = ref<'draft' | 'publish'>('draft')
const lastSavedAt = ref('')
const slugEditing = ref(false)
const slugManual = ref(false)
const sidebarOpen = ref(window.innerWidth >= 1200)
const openSections = ref(['summary', 'taxonomy', 'cover'])

const categories = ref<TaxonomyItem[]>([])
const tags = ref<TaxonomyItem[]>([])
const seriesList = ref<SeriesItem[]>([])
const form = ref<PostForm>(createEmptyForm())
const savedSnapshot = ref(JSON.stringify(createEmptyForm()))
const recoverableDraft = ref<LocalDraftPayload | null>(null)

const isDirty = computed(() => JSON.stringify(form.value) !== savedSnapshot.value)
const coverPreviewUrl = computed(() => resolveAssetUrl(form.value.coverUrl))

useUnsavedGuard(isDirty, '这篇文章有尚未保存的更改，确定要离开编辑器吗？')

let slugTimer: ReturnType<typeof setTimeout> | undefined
let draftTimer: ReturnType<typeof setTimeout> | undefined

function onTitleChange() {
  if (slugManual.value) return
  clearTimeout(slugTimer)
  slugTimer = setTimeout(() => {
    form.value.slug = toSlug(form.value.title)
  }, 350)
}

function onSlugBlur() {
  slugEditing.value = false
  if (form.value.slug.trim()) {
    form.value.slug = toSlug(form.value.slug)
    slugManual.value = true
  }
}

function readLocalDraft(key: string): LocalDraftPayload | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as LocalDraftPayload
    if (parsed && parsed.form && typeof parsed.savedAt === 'string') return parsed
  } catch {
    // 忽略损坏的本地缓存
  }
  return null
}

function clearLocalDraft(key = draftKey.value) {
  localStorage.removeItem(key)
}

function applyRecovery() {
  if (!recoverableDraft.value) return
  form.value = { ...createEmptyForm(), ...recoverableDraft.value.form }
  if (form.value.slug) slugManual.value = true
  recoverableDraft.value = null
  toast.success('已恢复本地草稿')
}

function discardRecovery() {
  clearLocalDraft()
  recoverableDraft.value = null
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

/** 确认上传：全部失败时保留弹窗并提示原因；有成功项则关闭并插入 Markdown */
async function confirmPasteUpload() {
  if (pasteUploading.value || !pastePreviews.value.length) return
  pasteUploading.value = true
  const results: EditorImgInsert[] = []
  let lastError = ''

  for (const item of pastePreviews.value) {
    const res = await uploadImage(item.file)
    if (!res.ok) {
      lastError = res.error
      toast.error(`「${item.file.name}」上传失败：${res.error}`)
      continue
    }
    const url = resolveAssetUrl(res.item.url) ?? res.item.url
    results.push({ url, alt: item.file.name, title: item.file.name })
  }
  pasteUploading.value = false
  if (!results.length) {
    if (!lastError) toast.error('上传失败')
    return
  }
  insertEditorImages(results)
}

async function loadTaxonomies() {
  try {
    const [catRes, tagRes, seriesRes] = await Promise.all([
      api.categories.$get(),
      api.tags.$get(),
      api.series.$get(),
    ])
    if (catRes.ok) categories.value = (await catRes.json()) as TaxonomyItem[]
    if (tagRes.ok) tags.value = (await tagRes.json()) as TaxonomyItem[]
    if (seriesRes.ok) seriesList.value = (await seriesRes.json()) as SeriesItem[]
  } catch {
    toast.error('分类与标签列表加载失败')
  }
}

async function loadPost() {
  const taxonomyPromise = loadTaxonomies()
  recoverableDraft.value = null
  lastSavedAt.value = ''

  if (isNew.value) {
    const empty = createEmptyForm()
    form.value = empty
    savedSnapshot.value = JSON.stringify(empty)
    slugManual.value = false
    const draft = readLocalDraft(draftKey.value)
    if (draft && (draft.form.title || draft.form.content)) {
      recoverableDraft.value = draft
    }
    await taxonomyPromise
    loading.value = false
    return
  }

  loading.value = true
  try {
    const res = await api.posts.manage[':id'].$get({ param: { id: id.value } })
    if (!res.ok) {
      toast.error(await extractErrorMessage(res, '文章不存在或加载失败'))
      router.push('/posts')
      return
    }
    const post = await res.json()
    const loaded: PostForm = {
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
    form.value = loaded
    savedSnapshot.value = JSON.stringify(loaded)
    slugManual.value = true

    const draft = readLocalDraft(draftKey.value)
    if (draft && JSON.stringify(draft.form) !== savedSnapshot.value) {
      recoverableDraft.value = draft
    }
  } catch {
    toast.error('网络异常，文章加载失败')
  } finally {
    await taxonomyPromise
    loading.value = false
  }
}

function nowTimeString() {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

/**
 * 原地保存文章（不踢回列表页）。新建首次保存后将路由无感替换为真实 ID。
 * @param targetPublished 目标发布状态
 */
async function save(targetPublished: boolean) {
  if (saving.value || loading.value) return

  const title = form.value.title.trim()
  if (!title) {
    toast.error('请先填写文章标题')
    return
  }

  let slug = form.value.slug.trim()
  if (!slug) {
    slug = toSlug(title)
    form.value.slug = slug
  }
  if (!slug) {
    toast.error('请填写有效的文章 Slug')
    slugEditing.value = true
    return
  }

  saveAction.value = targetPublished ? 'publish' : 'draft'
  saving.value = true

  const body = {
    title,
    slug,
    content: form.value.content,
    summary: form.value.summary,
    coverUrl: form.value.coverUrl,
    categoryId: form.value.categoryId,
    seriesId: form.value.seriesId,
    seriesOrder: form.value.seriesId ? (form.value.seriesOrder ?? null) : null,
    published: targetPublished,
    tagIds: form.value.tagIds,
  }

  const prevDraftKey = draftKey.value
  try {
    if (isNew.value) {
      const res = await api.posts.$post({ json: body })
      if (!res.ok) {
        toast.error(await extractErrorMessage(res, '保存失败'))
        return
      }
      const created = await res.json()
      form.value.title = title
      form.value.slug = slug
      form.value.published = targetPublished
      savedSnapshot.value = JSON.stringify(form.value)
      lastSavedAt.value = nowTimeString()
      clearLocalDraft(prevDraftKey)
      recoverableDraft.value = null
      slugManual.value = true
      toast.success(targetPublished ? '文章已发布' : '草稿已保存')
      await router.replace(`/posts/${created.id}`)
    } else {
      const res = await api.posts[':id'].$put({ param: { id: id.value }, json: body })
      if (!res.ok) {
        toast.error(await extractErrorMessage(res, '更新失败'))
        return
      }
      form.value.title = title
      form.value.slug = slug
      form.value.published = targetPublished
      savedSnapshot.value = JSON.stringify(form.value)
      lastSavedAt.value = nowTimeString()
      clearLocalDraft(prevDraftKey)
      recoverableDraft.value = null
      toast.success(targetPublished ? '文章已保存' : '已保存为草稿')
    }
  } catch {
    toast.error('网络异常，保存失败')
  } finally {
    saving.value = false
  }
}

async function unpublish() {
  const ok = await confirmDialog({
    title: '转为草稿',
    message: '转为草稿后文章将从前台隐藏，随时可以重新发布。',
    confirmText: '转为草稿',
    confirmColor: 'warning',
  })
  if (!ok) return
  await save(false)
}

function onEditorSave() {
  save(form.value.published)
}

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    save(form.value.published)
  }
}

// 自动将未保存的编辑内容暂存到 localStorage，防止误刷新丢失
watch(
  form,
  () => {
    if (loading.value) return
    clearTimeout(draftTimer)
    draftTimer = setTimeout(() => {
      if (!isDirty.value) {
        clearLocalDraft()
        return
      }
      const payload: LocalDraftPayload = {
        savedAt: new Date().toISOString(),
        form: form.value,
      }
      try {
        localStorage.setItem(draftKey.value, JSON.stringify(payload))
      } catch {
        // 忽略本地存储配额不足
      }
    }, 800)
  },
  { deep: true },
)

watch(
  id,
  (nextId, prevId) => {
    // 刚由新建无缝替换为真实 ID 时无需重复拉取
    if (prevId === 'new' && nextId !== 'new' && !isDirty.value && form.value.title) {
      return
    }
    loadPost()
  },
)

onMounted(() => {
  loadPost()
  window.addEventListener('keydown', onGlobalKeydown)
})

onUnmounted(() => {
  clearTimeout(slugTimer)
  clearTimeout(draftTimer)
  clearPasteState()
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<style scoped>
.editor-page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--v-layout-top, 56px));
  overflow: hidden;
}

.editor-topbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 16px;
  background: rgb(var(--v-theme-background));
}

.topbar-info {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.save-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.dirty-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgb(var(--v-theme-warning));
}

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
  padding: 12px 20px 16px;
}

.canvas-inner {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  width: 100%;
}

.editor-title {
  flex: 0 0 auto;
}

.editor-title :deep(input) {
  font-size: 1.95rem;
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
  margin: 4px 0 14px;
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
  max-width: 360px;
}

.slug-input :deep(input) {
  font-size: 0.82rem;
}

.md-editor-host {
  flex: 1;
  min-height: 0;
  border-radius: 8px;
  overflow: hidden;
}

.md-editor-host :deep(.md-editor) {
  height: 100%;
  border: none;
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
  background: rgba(var(--v-theme-on-surface), 0.05);
}

.paste-preview-item figcaption {
  margin-top: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-panel {
  width: 320px;
  flex-shrink: 0;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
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
  border-color: rgba(var(--v-border-color), var(--v-border-opacity));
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

.panel-slide-enter-active,
.panel-slide-leave-active {
  transition: transform 0.2s ease, opacity 0.2s ease;
}

.panel-slide-enter-from,
.panel-slide-leave-to {
  transform: translateX(24px);
  opacity: 0;
}

@media (max-width: 1200px) {
  .settings-panel {
    position: fixed;
    top: var(--v-layout-top, 56px);
    right: 0;
    bottom: 0;
    z-index: 20;
    box-shadow: -8px 0 24px rgba(0, 0, 0, 0.25);
  }
}

@media (max-width: 640px) {
  .editor-canvas {
    padding: 8px 12px 12px;
  }

  .editor-title :deep(input) {
    font-size: 1.5rem;
  }

  .settings-panel {
    width: min(320px, 90vw);
  }
}
</style>
