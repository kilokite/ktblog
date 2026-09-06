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
          />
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
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { useTheme } from 'vuetify'
import { MdEditor, type ToolbarNames } from 'md-editor-v3'
import 'md-editor-v3/lib/style.css'
import IconImageField from '../../components/form/IconImageField.vue'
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

/**
 * 将编辑器选中的图片上传到图床，并把可访问 URL 回填进 Markdown。
 * @param files 待上传的文件列表
 * @param callback 编辑器提供的插入回调，参数为图片 URL 列表
 */
async function onUploadImg(
  files: File[],
  callback: (urls: { url: string; alt: string; title: string }[]) => void,
) {
  const results: { url: string; alt: string; title: string }[] = []
  for (const file of files) {
    const item = await uploadImage(file)
    if (!item) continue
    const url = resolveAssetUrl(item.url) ?? item.url
    results.push({ url, alt: file.name, title: file.name })
  }
  callback(results)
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
})

async function save() {
  if (saving.value) return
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
