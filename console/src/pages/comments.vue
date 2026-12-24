<template>
  <div class="console-page">
    <div class="console-page-header">
      <div>
        <div class="console-page-title">评论管理</div>
        <div class="console-page-subtitle">审核、回复、隐藏或批量管理文章评论</div>
      </div>

      <div class="d-flex align-center ga-2 moderation-setting">
        <v-select
          v-model="moderation"
          :items="moderationOptions"
          item-title="label"
          item-value="value"
          label="新评论显示方式"
          density="compact"
          hide-details
          :disabled="configLoading || configSaving"
          @update:model-value="saveModeration"
        />
      </div>
    </div>

    <v-divider />

    <!-- 状态切换 + 搜索 -->
    <div class="filter-bar my-2">
      <v-tabs v-model="tab" color="primary" density="compact">
        <v-tab value="all">全部</v-tab>
        <v-tab value="PENDING">
          待审核
          <v-chip
            v-if="pendingCount > 0"
            size="x-small"
            color="warning"
            variant="tonal"
            class="ml-2"
          >
            {{ pendingCount }}
          </v-chip>
        </v-tab>
        <v-tab value="APPROVED">已通过</v-tab>
      </v-tabs>

      <v-text-field
        v-model="search"
        placeholder="搜索评论内容、访客或邮箱…"
        prepend-inner-icon="mdi-magnify"
        density="compact"
        hide-details
        clearable
        class="search-input"
      />
    </div>

    <!-- 批量操作栏 -->
    <template v-if="selectedIds.length">
      <v-divider />
      <div class="batch-bar py-2">
        <span class="text-body-2">已选 {{ selectedIds.length }} 条评论</span>
        <v-spacer />
        <v-btn
          size="small"
          variant="tonal"
          color="success"
          prepend-icon="mdi-check"
          :loading="batchLoading"
          @click="batchUpdateStatus('APPROVED')"
        >
          批量通过
        </v-btn>
        <v-btn
          size="small"
          variant="tonal"
          prepend-icon="mdi-eye-off-outline"
          :loading="batchLoading"
          @click="batchUpdateStatus('PENDING')"
        >
          批量隐藏
        </v-btn>
        <v-btn
          size="small"
          variant="tonal"
          color="error"
          prepend-icon="mdi-delete-outline"
          :loading="batchLoading"
          @click="batchDelete"
        >
          批量删除
        </v-btn>
        <v-btn size="small" variant="text" @click="selectedIds = []">取消</v-btn>
      </div>
    </template>

    <v-divider />
    <v-progress-linear v-if="loading" indeterminate class="mt-1" />

    <v-table v-else density="comfortable" class="console-table">
      <thead>
        <tr>
          <th style="width: 44px">
            <v-checkbox-btn
              :model-value="allSelected"
              :indeterminate="someSelected"
              density="compact"
              @update:model-value="toggleSelectAll"
            />
          </th>
          <th>评论内容</th>
          <th style="width: 148px">访客</th>
          <th style="width: 168px">所属文章</th>
          <th style="width: 86px">状态</th>
          <th style="width: 108px">时间</th>
          <th style="width: 132px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="comment in comments" :key="comment.id">
          <td>
            <v-checkbox-btn
              :model-value="selectedIds.includes(comment.id)"
              density="compact"
              @update:model-value="toggleSelect(comment.id)"
            />
          </td>
          <td class="comment-content-cell" @click="openReply(comment)">
            <div v-if="comment.parent" class="reply-quote text-caption text-medium-emphasis mb-1">
              回复 @{{ comment.parent.name }}：{{ comment.parent.content }}
            </div>
            <div class="comment-text">{{ comment.content }}</div>
          </td>
          <td>
            <div class="text-body-2 font-weight-medium text-truncate" style="max-width: 140px">
              {{ comment.name }}
            </div>
            <div class="text-caption text-medium-emphasis text-truncate" style="max-width: 140px">
              {{ comment.email ?? '—' }}
            </div>
          </td>
          <td>
            <a
              class="post-link text-body-2"
              :href="frontUrl(`/posts/${comment.post.slug}`)"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ comment.post.title }}
            </a>
          </td>
          <td class="text-no-wrap">
            <v-chip
              :color="comment.status === 'APPROVED' ? 'success' : 'warning'"
              size="small"
              variant="tonal"
            >
              {{ comment.status === 'APPROVED' ? '已通过' : '待审核' }}
            </v-chip>
          </td>
          <td class="text-no-wrap" :title="formatDateTime(comment.createdAt)">
            <span class="text-body-2 text-medium-emphasis">
              {{ formatRelativeTime(comment.createdAt) }}
            </span>
          </td>
          <td class="text-no-wrap">
            <div class="d-flex align-center">
              <v-tooltip text="查看全文 / 回复" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-reply-outline"
                    size="small"
                    variant="text"
                    color="primary"
                    @click="openReply(comment)"
                  />
                </template>
              </v-tooltip>

              <v-tooltip v-if="comment.status === 'PENDING'" text="通过审核" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-check"
                    size="small"
                    variant="text"
                    color="success"
                    @click="setStatus(comment, 'APPROVED')"
                  />
                </template>
              </v-tooltip>

              <v-tooltip v-else text="隐藏评论" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-eye-off-outline"
                    size="small"
                    variant="text"
                    @click="setStatus(comment, 'PENDING')"
                  />
                </template>
              </v-tooltip>

              <v-tooltip text="删除评论" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-delete-outline"
                    size="small"
                    variant="text"
                    color="error"
                    @click="remove(comment)"
                  />
                </template>
              </v-tooltip>
            </div>
          </td>
        </tr>
        <tr v-if="!comments.length">
          <td colspan="7" class="text-center text-medium-emphasis py-8">
            {{ (search ?? '').trim() ? '没有匹配的评论' : '暂无评论' }}
          </td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" @update:model-value="loadComments" />
    </div>

    <!-- 详情查看与快捷回复弹窗 -->
    <v-dialog v-model="replyDialog" max-width="580">
      <v-card v-if="activeComment" title="评论详情与回复">
        <v-card-text>
          <div class="d-flex align-center justify-space-between mb-2">
            <div>
              <span class="font-weight-medium">{{ activeComment.name }}</span>
              <span v-if="activeComment.email" class="text-caption text-medium-emphasis ml-2">
                {{ activeComment.email }}
              </span>
            </div>
            <span class="text-caption text-medium-emphasis">
              {{ formatDateTime(activeComment.createdAt) }}
            </span>
          </div>

          <div class="text-caption text-medium-emphasis mb-3">
            文章：{{ activeComment.post.title }}
          </div>

          <div v-if="activeComment.parent" class="reply-context mb-3">
            <div class="text-caption text-medium-emphasis">
              回复 @{{ activeComment.parent.name }}：
            </div>
            <div class="text-body-2 mt-1">{{ activeComment.parent.content }}</div>
          </div>

          <div class="comment-full-body text-body-2">{{ activeComment.content }}</div>

          <v-divider class="my-4" />

          <v-textarea
            v-model="replyContent"
            label="以管理员身份回复"
            placeholder="输入回复内容（Ctrl+Enter 发送）…"
            rows="3"
            auto-grow
            hide-details
            @keydown.ctrl.enter="submitReply"
            @keydown.meta.enter="submitReply"
          />
        </v-card-text>

        <v-divider />

        <v-card-actions>
          <v-btn
            v-if="activeComment.status === 'PENDING'"
            variant="text"
            color="success"
            prepend-icon="mdi-check"
            @click="approveFromDialog"
          >
            仅通过审核
          </v-btn>
          <v-spacer />
          <v-btn variant="text" @click="replyDialog = false">关闭</v-btn>
          <v-btn
            color="primary"
            variant="flat"
            :loading="replySubmitting"
            :disabled="!replyContent.trim()"
            @click="submitReply"
          >
            发送回复
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { confirmDialog } from '../composables/useConfirm'
import {
  extractErrorMessage,
  formatDateTime,
  formatRelativeTime,
  frontUrl,
} from '../lib/format'
import { api } from '../server'
import { useMainStore } from '../store/mainStore'

type CommentStatus = 'PENDING' | 'APPROVED'
type CommentItem = {
  id: string
  name: string
  email: string | null
  content: string
  status: CommentStatus
  createdAt: string
  post: { id: string; title: string; slug: string }
  parent: { id: string; name: string; content: string } | null
}

const moderationOptions = [
  { label: '新评论立即显示', value: 'instant' },
  { label: '审核通过后显示', value: 'review' },
] as const

const mainStore = useMainStore()

const tab = ref<'all' | CommentStatus>('all')
const search = ref('')
const page = ref(1)
const size = 20
const comments = ref<CommentItem[]>([])
const pendingCount = ref(0)
const totalPages = ref(0)
const loading = ref(true)

const configLoading = ref(true)
const configSaving = ref(false)
const moderation = ref<'instant' | 'review'>('instant')

const selectedIds = ref<string[]>([])
const batchLoading = ref(false)

const replyDialog = ref(false)
const activeComment = ref<CommentItem | null>(null)
const replyContent = ref('')
const replySubmitting = ref(false)

let searchTimer: ReturnType<typeof setTimeout> | undefined

const allSelected = computed(
  () => comments.value.length > 0 && selectedIds.value.length === comments.value.length,
)
const someSelected = computed(
  () => selectedIds.value.length > 0 && selectedIds.value.length < comments.value.length,
)

function toggleSelect(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((item) => item !== id)
  } else {
    selectedIds.value = [...selectedIds.value, id]
  }
}

function toggleSelectAll() {
  if (allSelected.value) {
    selectedIds.value = []
  } else {
    selectedIds.value = comments.value.map((c) => c.id)
  }
}

async function loadComments() {
  loading.value = true
  selectedIds.value = []
  try {
    const query: Record<string, string> = {
      page: String(page.value),
      size: String(size),
    }
    if (tab.value !== 'all') query.status = tab.value
    const keyword = (search.value ?? '').trim()
    if (keyword) query.search = keyword

    const res = await api.comments.manage.$get({ query })
    if (res.ok) {
      const data = await res.json()
      comments.value = data.comments as CommentItem[]
      totalPages.value = Math.ceil(data.total / size)
      pendingCount.value = data.pendingCount ?? 0
      mainStore.setPendingCommentsCount(pendingCount.value)
    } else {
      toast.error(await extractErrorMessage(res, '评论列表加载失败'))
    }
  } catch {
    toast.error('网络异常，评论列表加载失败')
  } finally {
    loading.value = false
  }
}

async function loadConfig() {
  configLoading.value = true
  try {
    const res = await api['site-config'].$get()
    if (res.ok) {
      const cfg = await res.json()
      moderation.value = cfg.comments.moderation
    }
  } catch {
    toast.error('审核模式加载失败')
  } finally {
    configLoading.value = false
  }
}

async function saveModeration(next: 'instant' | 'review') {
  configSaving.value = true
  try {
    const res = await api['site-config'].$put({
      json: { comments: { moderation: next } },
    })
    if (res.ok) {
      toast.success(next === 'review' ? '已切换为「审核通过后显示」' : '已切换为「新评论立即显示」')
    } else {
      toast.error(await extractErrorMessage(res, '审核模式保存失败'))
      await loadConfig()
    }
  } catch {
    toast.error('网络异常，保存失败')
  } finally {
    configSaving.value = false
  }
}

async function setStatus(comment: CommentItem, status: CommentStatus) {
  try {
    const res = await api.comments[':id'].status.$put({
      param: { id: comment.id },
      json: { status },
    })
    if (res.ok) {
      toast.success(status === 'APPROVED' ? '评论已通过' : '评论已隐藏')
      await loadComments()
    } else {
      toast.error(await extractErrorMessage(res, '操作失败'))
    }
  } catch {
    toast.error('网络异常，操作失败')
  }
}

async function remove(comment: CommentItem) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除 ${comment.name} 的评论？其下所有回复也会被删除。`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return
  try {
    const res = await api.comments[':id'].$delete({ param: { id: comment.id } })
    if (res.ok) {
      toast.success('评论已删除')
      await loadComments()
    } else {
      toast.error(await extractErrorMessage(res, '删除失败'))
    }
  } catch {
    toast.error('网络异常，删除失败')
  }
}

async function batchUpdateStatus(status: CommentStatus) {
  if (!selectedIds.value.length) return
  batchLoading.value = true
  try {
    const res = await api.comments['batch-status'].$put({
      json: { ids: selectedIds.value, status },
    })
    if (res.ok) {
      toast.success(status === 'APPROVED' ? '已批量通过所选评论' : '已批量隐藏所选评论')
      await loadComments()
    } else {
      toast.error(await extractErrorMessage(res, '批量操作失败'))
    }
  } catch {
    toast.error('网络异常，批量操作失败')
  } finally {
    batchLoading.value = false
  }
}

async function batchDelete() {
  if (!selectedIds.value.length) return
  const ok = await confirmDialog({
    title: '批量删除评论',
    message: `确认删除已选的 ${selectedIds.value.length} 条评论？这些评论下的回复也会一并删除。`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return

  batchLoading.value = true
  try {
    const res = await api.comments.batch.$delete({
      json: { ids: selectedIds.value },
    })
    if (res.ok) {
      toast.success('已批量删除评论')
      await loadComments()
    } else {
      toast.error(await extractErrorMessage(res, '批量删除失败'))
    }
  } catch {
    toast.error('网络异常，批量删除失败')
  } finally {
    batchLoading.value = false
  }
}

function openReply(comment: CommentItem) {
  activeComment.value = comment
  replyContent.value = ''
  replyDialog.value = true
}

async function approveFromDialog() {
  if (!activeComment.value) return
  await setStatus(activeComment.value, 'APPROVED')
  replyDialog.value = false
}

async function submitReply() {
  if (!activeComment.value || !replyContent.value.trim() || replySubmitting.value) return
  replySubmitting.value = true
  try {
    const res = await api.comments[':id'].reply.$post({
      param: { id: activeComment.value.id },
      json: { content: replyContent.value.trim() },
    })
    if (res.ok) {
      // 如果原评论还是待审核，顺手自动通过以便回复可见
      if (activeComment.value.status === 'PENDING') {
        await api.comments[':id'].status.$put({
          param: { id: activeComment.value.id },
          json: { status: 'APPROVED' },
        })
      }
      toast.success('回复已发送')
      replyDialog.value = false
      await loadComments()
    } else {
      toast.error(await extractErrorMessage(res, '回复发送失败'))
    }
  } catch {
    toast.error('网络异常，回复发送失败')
  } finally {
    replySubmitting.value = false
  }
}

watch(tab, () => {
  page.value = 1
  loadComments()
})

watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    loadComments()
  }, 260)
})

onMounted(() => {
  loadComments()
  loadConfig()
})

onUnmounted(() => clearTimeout(searchTimer))
</script>

<style scoped>
.moderation-setting {
  width: 240px;
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.search-input {
  width: 260px;
}

.batch-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.comment-content-cell {
  min-width: 220px;
  cursor: pointer;
  padding-top: 10px !important;
  padding-bottom: 10px !important;
}

.reply-quote {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  border-left: 2px solid rgba(var(--v-theme-primary), 0.5);
  padding-left: 8px;
}

.comment-text {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
  line-height: 1.45;
}

.post-link {
  color: inherit;
  text-decoration: none;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.post-link:hover {
  color: rgb(var(--v-theme-primary));
}

.reply-context {
  padding: 8px 12px;
  border-left: 2px solid rgba(var(--v-theme-on-surface), 0.25);
  background: rgba(var(--v-theme-on-surface), 0.04);
}

.comment-full-body {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
}

@media (max-width: 768px) {
  .moderation-setting,
  .search-input {
    width: 100%;
  }
}
</style>
