<template>
  <div class="console-page">
    <div class="console-page-header">
      <div>
        <div class="console-page-title">文章管理</div>
        <div class="console-page-subtitle">共 {{ total }} 篇文章</div>
      </div>
      <v-btn color="primary" prepend-icon="mdi-plus" to="/posts/new">
        新建文章
      </v-btn>
    </div>

    <v-divider />

    <!-- 状态切换与多条件筛选栏 -->
    <div class="filter-bar my-2">
      <v-tabs v-model="tab" color="primary" density="compact">
        <v-tab value="all">全部</v-tab>
        <v-tab value="published">已发布</v-tab>
        <v-tab value="draft">草稿</v-tab>
      </v-tabs>

      <div class="filter-controls">
        <v-text-field
          v-model="search"
          placeholder="搜索标题或 Slug…"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          hide-details
          clearable
          class="filter-search"
        />
        <v-select
          v-model="categoryId"
          :items="categories"
          item-title="name"
          item-value="id"
          placeholder="全部分类"
          density="compact"
          hide-details
          clearable
          class="filter-select"
        />
        <v-select
          v-model="sort"
          :items="sortOptions"
          item-title="label"
          item-value="value"
          density="compact"
          hide-details
          class="filter-sort"
        />
      </div>
    </div>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-1" />

    <v-table v-else density="comfortable" class="console-table posts-table">
      <thead>
        <tr>
          <th>标题</th>
          <th style="width: 240px">分类与标签</th>
          <th style="width: 108px">状态</th>
          <th style="width: 92px">浏览</th>
          <th style="width: 132px">最近更新</th>
          <th style="width: 184px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="post in posts" :key="post.id">
          <td class="title-cell">
            <router-link :to="`/posts/${post.id}`" class="post-title-link">
              {{ post.title }}
            </router-link>
            <div class="post-meta-sub text-caption text-medium-emphasis">
              <span>/{{ post.slug }}</span>
              <span v-if="post.series" class="series-badge">系列：{{ post.series.title }}</span>
            </div>
          </td>
          <td>
            <div class="text-body-2">{{ post.category?.name ?? '—' }}</div>
            <div v-if="post.tags.length" class="tag-row">
              <v-chip
                v-for="t in post.tags.slice(0, 2)"
                :key="t.tag.id"
                size="x-small"
                variant="tonal"
              >
                {{ t.tag.name }}
              </v-chip>
              <span v-if="post.tags.length > 2" class="text-caption text-medium-emphasis ml-1">
                +{{ post.tags.length - 2 }}
              </span>
            </div>
          </td>
          <td class="text-no-wrap">
            <v-chip
              :color="post.published ? 'success' : undefined"
              size="small"
              variant="tonal"
            >
              {{ post.published ? '已发布' : '草稿' }}
            </v-chip>
          </td>
          <td class="tabular-nums text-no-wrap">{{ post.viewCount.toLocaleString('zh-CN') }}</td>
          <td class="text-no-wrap" :title="formatDateTime(post.updatedAt || post.createdAt)">
            <span class="text-body-2 text-medium-emphasis">
              {{ formatRelativeTime(post.updatedAt || post.createdAt) }}
            </span>
          </td>
          <td>
            <div class="d-flex align-center ga-1">
              <v-tooltip text="编辑文章" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-pencil-outline"
                    size="small"
                    variant="text"
                    :to="`/posts/${post.id}`"
                  />
                </template>
              </v-tooltip>

              <v-tooltip
                :text="post.published ? '转为草稿（下架）' : '立即发布'"
                location="top"
              >
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    :icon="post.published ? 'mdi-eye-off-outline' : 'mdi-publish'"
                    size="small"
                    variant="text"
                    :color="post.published ? undefined : 'success'"
                    :loading="togglingId === post.id"
                    @click="togglePublish(post)"
                  />
                </template>
              </v-tooltip>

              <v-tooltip v-if="post.published" text="在前台打开" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-open-in-new"
                    size="small"
                    variant="text"
                    :href="frontUrl(`/posts/${post.slug}`)"
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                </template>
              </v-tooltip>

              <v-tooltip text="删除文章" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-delete-outline"
                    size="small"
                    variant="text"
                    color="error"
                    @click="remove(post)"
                  />
                </template>
              </v-tooltip>
            </div>
          </td>
        </tr>
        <tr v-if="!posts.length">
          <td colspan="6" class="text-center text-medium-emphasis py-8">
            {{ hasActiveFilter ? '没有符合筛选条件的文章' : '暂无文章，点击右上角「新建文章」开始创作' }}
          </td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" @update:model-value="load" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { confirmDialog } from '../../composables/useConfirm'
import {
  extractErrorMessage,
  formatDateTime,
  formatRelativeTime,
  frontUrl,
} from '../../lib/format'
import { api } from '../../server'

type PostItem = {
  id: string
  title: string
  slug: string
  summary: string | null
  coverUrl: string | null
  published: boolean
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  viewCount: number
  category: { id: string; name: string; slug: string } | null
  series: { id: string; title: string } | null
  tags: { tag: { id: string; name: string; slug: string } }[]
}

const sortOptions = [
  { label: '按最近更新', value: 'updatedAt' },
  { label: '按创建时间', value: 'createdAt' },
  { label: '按发布时间', value: 'publishedAt' },
  { label: '按阅读量', value: 'viewCount' },
]

const tab = ref('all')
const search = ref('')
const categoryId = ref<string | null>(null)
const sort = ref('updatedAt')
const page = ref(1)
const size = 20

const categories = ref<{ id: string; name: string }[]>([])
const posts = ref<PostItem[]>([])
const total = ref(0)
const totalPages = ref(0)
const loading = ref(true)
const togglingId = ref<string | null>(null)

const hasActiveFilter = computed(
  () => Boolean((search.value ?? '').trim() || categoryId.value || tab.value !== 'all'),
)

let searchTimer: ReturnType<typeof setTimeout> | undefined

async function loadCategories() {
  try {
    const res = await api.categories.$get()
    if (res.ok) categories.value = await res.json()
  } catch {
    // 分类加载失败不影响文章列表展示
  }
}

async function load() {
  loading.value = true
  try {
    const query: Record<string, string> = {
      page: String(page.value),
      size: String(size),
      sort: sort.value,
    }
    if (tab.value !== 'all') query.published = tab.value === 'published' ? 'true' : 'false'
    if (categoryId.value) query.categoryId = categoryId.value
    const keyword = (search.value ?? '').trim()
    if (keyword) query.search = keyword

    const res = await api.posts.manage.$get({ query })
    if (res.ok) {
      const data = await res.json()
      posts.value = data.posts as PostItem[]
      total.value = data.total
      totalPages.value = Math.ceil(data.total / size)
    } else {
      toast.error(await extractErrorMessage(res, '文章列表加载失败'))
    }
  } catch {
    toast.error('网络异常，文章列表加载失败')
  } finally {
    loading.value = false
  }
}

async function togglePublish(post: PostItem) {
  const nextPublished = !post.published
  togglingId.value = post.id
  try {
    const res = await api.posts[':id'].$put({
      param: { id: post.id },
      json: { published: nextPublished },
    })
    if (res.ok) {
      toast.success(nextPublished ? `「${post.title}」已发布` : `「${post.title}」已转为草稿`)
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '状态更新失败'))
    }
  } catch {
    toast.error('网络异常，操作失败')
  } finally {
    togglingId.value = null
  }
}

async function remove(post: PostItem) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除「${post.title}」？文章及其关联评论将被永久删除。`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return
  try {
    const res = await api.posts[':id'].$delete({ param: { id: post.id } })
    if (res.ok) {
      toast.success('文章已删除')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '删除失败'))
    }
  } catch {
    toast.error('网络异常，删除失败')
  }
}

watch([tab, categoryId, sort], () => {
  page.value = 1
  load()
})

watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    load()
  }, 260)
})

onMounted(() => {
  loadCategories()
  load()
})

onUnmounted(() => clearTimeout(searchTimer))
</script>

<style scoped>
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.filter-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.filter-search {
  width: 240px;
}

.filter-select {
  width: 156px;
}

.filter-sort {
  width: 148px;
}

.posts-table :deep(tbody td) {
  height: auto !important;
  padding-top: 10px !important;
  padding-bottom: 10px !important;
  vertical-align: middle;
}

.title-cell {
  max-width: 560px;
  padding-right: 20px !important;
}

.post-title-link {
  color: inherit;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 500;
  line-height: 1.4;
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.post-title-link:hover {
  color: rgb(var(--v-theme-primary));
}

.post-meta-sub {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 3px;
  opacity: 0.62;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.series-badge {
  opacity: 0.9;
}

.tag-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 768px) {
  .filter-search,
  .filter-select,
  .filter-sort {
    width: 100%;
  }
}
</style>
