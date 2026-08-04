<template>
  <div class="pa-4">
    <div class="d-flex align-center mb-4">
      <v-btn icon="mdi-arrow-left" variant="text" @click="$router.push('/posts')" />
      <span class="text-h6 ml-2">{{ isNew ? '新建文章' : '编辑文章' }}</span>
    </div>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-2" />

    <div v-else class="editor-layout mt-4">
      <!-- 主编辑区 -->
      <div class="editor-main">
        <v-text-field
          v-model="form.title"
          placeholder="输入文章标题..."
          variant="plain"
          hide-details
          class="editor-title"
          @update:model-value="onTitleChange"
        />

        <div class="slug-row mt-1 mb-3">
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

      <!-- 侧边栏 -->
      <div class="editor-sidebar">
        <div class="sidebar-inner">
          <!-- 发布 -->
          <div class="d-flex align-center">
            <v-chip
              :color="form.published ? 'success' : 'default'"
              size="small"
              variant="tonal"
              label
            >
              {{ form.published ? '已发布' : '草稿' }}
            </v-chip>
            <v-switch
              v-model="form.published"
              color="primary"
              hide-details
              density="compact"
              class="ml-2 flex-grow-0"
            />
            <v-spacer />
            <v-btn
              color="primary"
              size="small"
              :loading="saving"
              @click="save"
            >
              保存
            </v-btn>
          </div>

          <v-divider class="my-3" />

          <!-- 摘要 -->
          <div class="text-subtitle-2 text-medium-emphasis mb-2">摘要</div>
          <v-textarea
            v-model="form.summary"
            placeholder="简短描述..."
            variant="outlined"
            density="compact"
            rows="2"
            hide-details
          />

          <v-divider class="my-3" />

          <!-- 分类 & 标签 -->
          <div class="text-subtitle-2 text-medium-emphasis mb-2">分类 & 标签</div>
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

          <v-divider class="my-3" />

          <!-- 封面图 -->
          <div class="text-subtitle-2 text-medium-emphasis mb-2">封面图</div>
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

          <v-divider class="my-3" />

          <!-- 系列 -->
          <div class="text-subtitle-2 text-medium-emphasis mb-2">系列</div>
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
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
  if (ok) router.push('/posts')
}
</script>

<style scoped>
.editor-layout {
  display: flex;
  gap: 32px;
}

.editor-main {
  flex: 1;
  min-width: 0;
}

.editor-sidebar {
  width: 300px;
  flex-shrink: 0;
}

.sidebar-inner {
  position: sticky;
  top: 80px;
}

.editor-title :deep(input) {
  font-size: 1.5rem;
  font-weight: 500;
  line-height: 1.3;
}

.slug-row {
  min-height: 28px;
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
  border-radius: 8px;
  overflow: hidden;
  min-height: 520px;
}

.md-editor-host :deep(.md-editor) {
  height: min(70vh, 720px);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}

.panel-flush :deep(.v-expansion-panel-text__wrapper) {
  padding-left: 0;
  padding-right: 0;
}
</style>
