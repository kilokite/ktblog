<template>
  <div class="console-page">
    <div class="console-page-header">
      <div>
        <div class="console-page-title">概览</div>
        <div class="console-page-subtitle">站点内容、待办审核与服务端运行状态</div>
      </div>
      <div class="d-flex align-center ga-2">
        <v-btn
          variant="text"
          size="small"
          prepend-icon="mdi-refresh"
          :loading="loading"
          @click="load"
        >
          刷新
        </v-btn>
        <v-btn
          color="primary"
          size="small"
          prepend-icon="mdi-pencil-plus-outline"
          to="/posts/new"
        >
          写新文章
        </v-btn>
      </div>
    </div>

    <v-divider />

    <v-progress-linear v-if="loading && !overview" indeterminate class="mt-2" />

    <v-alert
      v-else-if="loadError"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-4"
    >
      {{ loadError }}
    </v-alert>

    <template v-else-if="overview">
      <!-- 核心指标条（仅靠留白与横向分割线分区，不使用竖向框线） -->
      <div class="metrics-strip">
        <router-link to="/posts" class="metric-cell">
          <div class="metric-label">文章</div>
          <div class="metric-value">{{ overview.counts.postsTotal }}</div>
          <div class="metric-sub">
            <span>已发布 {{ overview.counts.postsPublished }}</span>
            <span>草稿 {{ overview.counts.postsDraft }}</span>
          </div>
        </router-link>

        <router-link to="/comments" class="metric-cell">
          <div class="metric-label">待审核评论</div>
          <div
            class="metric-value"
            :class="{ 'text-warning': overview.counts.commentsPending > 0 }"
          >
            {{ overview.counts.commentsPending }}
          </div>
          <div class="metric-sub">
            <span>累计 {{ overview.counts.commentsTotal }} 条</span>
          </div>
        </router-link>

        <div class="metric-cell metric-cell--static">
          <div class="metric-label">总阅读量</div>
          <div class="metric-value">
            {{ overview.counts.totalViews.toLocaleString('zh-CN') }}
          </div>
          <div class="metric-sub">
            <span>分类 {{ overview.counts.categories }}</span>
            <span>标签 {{ overview.counts.tags }}</span>
            <span>系列 {{ overview.counts.series }}</span>
          </div>
        </div>

        <router-link to="/images" class="metric-cell">
          <div class="metric-label">图床</div>
          <div class="metric-value">{{ overview.counts.images }}</div>
          <div class="metric-sub">
            <span>友链 {{ overview.counts.friendLinks }} 个</span>
          </div>
        </router-link>
      </div>

      <v-divider />

      <!-- 中部两栏：近期文章 & 待审核评论 -->
      <div class="overview-columns">
        <section class="overview-col">
          <div class="section-head">
            <span class="text-subtitle-2 font-weight-medium">最近编辑的文章</span>
            <v-btn variant="text" size="x-small" to="/posts" append-icon="mdi-arrow-right">
              全部文章
            </v-btn>
          </div>

          <v-divider />

          <div v-if="overview.recentPosts.length" class="row-list">
            <div
              v-for="post in overview.recentPosts"
              :key="post.id"
              class="row-item"
            >
              <div class="row-item-main">
                <router-link :to="`/posts/${post.id}`" class="row-link">
                  {{ post.title }}
                </router-link>
                <div class="row-meta text-caption text-medium-emphasis mt-1">
                  <span>{{ post.category?.name ?? '未分类' }}</span>
                  <span>更新于 {{ formatRelativeTime(post.updatedAt) }}</span>
                  <span>{{ post.viewCount.toLocaleString('zh-CN') }} 阅读</span>
                </div>
              </div>
              <div class="d-flex align-center ga-1 flex-shrink-0">
                <v-chip
                  size="x-small"
                  variant="tonal"
                  :color="post.published ? 'success' : undefined"
                >
                  {{ post.published ? '已发布' : '草稿' }}
                </v-chip>
                <v-tooltip v-if="post.published" text="在前台查看" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-open-in-new"
                      size="x-small"
                      variant="text"
                      :href="frontUrl(`/posts/${post.slug}`)"
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  </template>
                </v-tooltip>
              </div>
            </div>
          </div>

          <div v-else class="text-center text-medium-emphasis py-8 text-body-2">
            还没有文章，点击右上角「写新文章」开始吧
          </div>
        </section>

        <section class="overview-col overview-col--right">
          <div class="section-head">
            <div class="d-flex align-center ga-2">
              <span class="text-subtitle-2 font-weight-medium">待审核评论</span>
              <v-chip
                v-if="overview.counts.commentsPending > 0"
                size="x-small"
                color="warning"
                variant="tonal"
              >
                {{ overview.counts.commentsPending }}
              </v-chip>
            </div>
            <v-btn variant="text" size="x-small" to="/comments" append-icon="mdi-arrow-right">
              评论管理
            </v-btn>
          </div>

          <v-divider />

          <div v-if="overview.pendingComments.length" class="row-list">
            <div
              v-for="comment in overview.pendingComments"
              :key="comment.id"
              class="row-item"
            >
              <div class="row-item-main">
                <div class="d-flex align-center ga-2">
                  <span class="text-body-2 font-weight-medium">{{ comment.name }}</span>
                  <span class="text-caption text-medium-emphasis">
                    {{ formatRelativeTime(comment.createdAt) }}
                  </span>
                </div>
                <div class="comment-snippet text-body-2 mt-1">
                  {{ comment.content }}
                </div>
                <div class="text-caption text-medium-emphasis mt-1">
                  文章：{{ comment.post.title }}
                </div>
              </div>
              <div class="d-flex align-center ga-1 flex-shrink-0">
                <v-tooltip text="通过审核" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-check"
                      size="x-small"
                      variant="text"
                      color="success"
                      :loading="actingCommentId === comment.id"
                      @click="approveComment(comment.id)"
                    />
                  </template>
                </v-tooltip>
                <v-tooltip text="删除评论" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-delete-outline"
                      size="x-small"
                      variant="text"
                      color="error"
                      :loading="actingCommentId === comment.id"
                      @click="deleteComment(comment.id, comment.name)"
                    />
                  </template>
                </v-tooltip>
              </div>
            </div>
          </div>

          <div v-else class="text-center text-medium-emphasis py-8 text-body-2">
            暂无待审核评论
          </div>
        </section>
      </div>

      <v-divider />

      <!-- 服务端运行指标 -->
      <section class="pt-4">
        <div class="section-head mb-2">
          <span class="text-subtitle-2 font-weight-medium">服务端运行态</span>
          <v-btn variant="text" size="x-small" to="/admin" append-icon="mdi-arrow-right">
            缓存与后台设置
          </v-btn>
        </div>

        <div class="runtime-strip">
          <div class="runtime-item">
            <span class="text-caption text-medium-emphasis">运行时间</span>
            <span class="text-body-2 font-weight-medium">
              {{ formatUptime(overview.stats.uptime) }}
            </span>
          </div>
          <div class="runtime-item">
            <span class="text-caption text-medium-emphasis">内存占用</span>
            <span class="text-body-2 font-weight-medium">{{ overview.stats.memoryMB }} MB</span>
          </div>
          <div class="runtime-item">
            <span class="text-caption text-medium-emphasis">平均 SSR 渲染</span>
            <span class="text-body-2 font-weight-medium">{{ overview.stats.avgRenderMs }} ms</span>
          </div>
          <div
            v-for="(val, key) in overview.stats.counters"
            :key="key"
            class="runtime-item"
          >
            <span class="text-caption text-medium-emphasis">{{ counterLabel(String(key)) }}</span>
            <span class="text-body-2 font-weight-medium">{{ val }}</span>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import { confirmDialog } from '../composables/useConfirm'
import { extractErrorMessage, formatRelativeTime, frontUrl } from '../lib/format'
import { api } from '../server'
import { useMainStore } from '../store/mainStore'

interface OverviewData {
  counts: {
    postsTotal: number
    postsPublished: number
    postsDraft: number
    commentsTotal: number
    commentsPending: number
    categories: number
    tags: number
    series: number
    friendLinks: number
    images: number
    totalViews: number
  }
  recentPosts: {
    id: string
    title: string
    slug: string
    published: boolean
    viewCount: number
    updatedAt: string
    createdAt: string
    category: { id: string; name: string } | null
  }[]
  pendingComments: {
    id: string
    name: string
    email: string | null
    content: string
    createdAt: string
    post: { id: string; title: string; slug: string }
  }[]
  stats: {
    uptime: number
    memoryMB: number
    avgRenderMs: number
    counters: Record<string, number>
  }
}

const mainStore = useMainStore()
const overview = ref<OverviewData | null>(null)
const loading = ref(true)
const loadError = ref('')
const actingCommentId = ref<string | null>(null)

const COUNTER_LABELS: Record<string, string> = {
  ssr_render: '页面渲染次数',
  api_request: 'API 请求次数',
  auth_login: '登录成功次数',
  auth_fail: '登录失败次数',
}

function counterLabel(key: string) {
  return COUNTER_LABELS[key] ?? key
}

function formatUptime(seconds: number) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const parts: string[] = []
  if (d) parts.push(`${d}天`)
  if (h) parts.push(`${h}时`)
  if (m) parts.push(`${m}分`)
  parts.push(`${s}秒`)
  return parts.join(' ')
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await api.admin.overview.$get()
    if (!res.ok) {
      loadError.value = await extractErrorMessage(res, '概览数据加载失败')
      return
    }
    const data = (await res.json()) as OverviewData
    overview.value = data
    mainStore.setPendingCommentsCount(data.counts.commentsPending)
  } catch {
    loadError.value = '网络异常，无法加载概览数据'
  } finally {
    loading.value = false
  }
}

async function approveComment(id: string) {
  actingCommentId.value = id
  try {
    const res = await api.comments[':id'].status.$put({
      param: { id },
      json: { status: 'APPROVED' },
    })
    if (res.ok) {
      toast.success('评论已通过')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '审核失败'))
    }
  } finally {
    actingCommentId.value = null
  }
}

async function deleteComment(id: string, name: string) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除 ${name} 的评论？其下所有回复也会一并删除。`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return

  actingCommentId.value = id
  try {
    const res = await api.comments[':id'].$delete({ param: { id } })
    if (res.ok) {
      toast.success('评论已删除')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '删除失败'))
    }
  } finally {
    actingCommentId.value = null
  }
}

onMounted(load)
</script>

<style scoped>
.metrics-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 6px 0;
}

.metric-cell {
  display: block;
  padding: 14px 12px;
  border-radius: 6px;
  color: inherit;
  text-decoration: none;
  transition: background-color 0.14s ease;
}

.metric-cell:not(.metric-cell--static):hover {
  background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.metric-label {
  font-size: 0.78rem;
  opacity: 0.65;
}

.metric-value {
  font-size: 1.75rem;
  font-weight: 600;
  line-height: 1.25;
  margin-top: 4px;
  font-variant-numeric: tabular-nums;
}

.metric-sub {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 0.76rem;
  opacity: 0.6;
  margin-top: 4px;
}

.overview-columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 32px;
}

.overview-col {
  padding: 16px 0;
  min-width: 0;
}

.overview-col--right {
  padding: 16px 0;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
}

.row-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.row-item:last-child {
  border-bottom: none;
}

.row-item-main {
  min-width: 0;
  flex: 1;
}

.row-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}

.row-link {
  color: inherit;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 500;
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-link:hover {
  color: rgb(var(--v-theme-primary));
}

.comment-snippet {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  opacity: 0.85;
  word-break: break-word;
}

.runtime-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
  padding: 8px 0;
}

.runtime-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

@media (max-width: 960px) {
  .metrics-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .overview-columns {
    grid-template-columns: 1fr;
    gap: 0;
  }

  .overview-col--right {
    border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  }
}
</style>
