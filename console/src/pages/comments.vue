<template>
  <div class="pa-4">
    <div class="d-flex align-center mb-4">
      <div>
        <div class="text-h6">评论管理</div>
        <div class="text-caption text-medium-emphasis">审核、隐藏或删除文章评论</div>
      </div>
      <v-spacer />
      <div class="d-flex align-center ga-2 moderation-setting">
        <v-select
          v-model="moderation"
          :items="moderationOptions"
          item-title="label"
          item-value="value"
          label="新评论显示方式"
          density="compact"
          hide-details
          :disabled="configLoading"
        />
        <v-btn
          color="primary"
          variant="tonal"
          :loading="configSaving"
          :disabled="configLoading"
          @click="saveModeration"
        >
          保存
        </v-btn>
      </div>
    </div>

    <v-divider />

    <v-tabs v-model="tab" class="my-2">
      <v-tab value="all">全部</v-tab>
      <v-tab value="PENDING">待审核</v-tab>
      <v-tab value="APPROVED">已通过</v-tab>
    </v-tabs>

    <v-divider />
    <v-alert v-if="notice" :type="noticeType" variant="tonal" density="compact" class="mt-3">
      {{ notice }}
    </v-alert>
    <v-progress-linear v-if="loading" indeterminate class="mt-2" />

    <v-table v-else density="compact">
      <thead>
        <tr>
          <th>内容</th>
          <th>访客</th>
          <th>文章</th>
          <th>回复对象</th>
          <th>状态</th>
          <th>时间</th>
          <th style="width: 150px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="comment in comments" :key="comment.id">
          <td class="comment-content-cell" :title="comment.content">{{ comment.content }}</td>
          <td>
            <div>{{ comment.name }}</div>
            <div class="text-caption text-medium-emphasis">{{ comment.email ?? '—' }}</div>
          </td>
          <td>{{ comment.post.title }}</td>
          <td>{{ comment.parent?.name ?? '—' }}</td>
          <td>
            <v-chip
              :color="comment.status === 'APPROVED' ? 'success' : 'warning'"
              size="small"
              variant="tonal"
            >
              {{ comment.status === 'APPROVED' ? '已通过' : '待审核' }}
            </v-chip>
          </td>
          <td>{{ formatDate(comment.createdAt) }}</td>
          <td>
            <v-btn
              v-if="comment.status === 'PENDING'"
              icon="mdi-check"
              title="通过"
              size="small"
              variant="text"
              color="success"
              @click="setStatus(comment, 'APPROVED')"
            />
            <v-btn
              v-else
              icon="mdi-eye-off-outline"
              title="隐藏"
              size="small"
              variant="text"
              @click="setStatus(comment, 'PENDING')"
            />
            <v-btn
              icon="mdi-delete"
              title="删除"
              size="small"
              variant="text"
              color="error"
              @click="remove(comment)"
            />
          </td>
        </tr>
        <tr v-if="!comments.length">
          <td colspan="7" class="text-center text-medium-emphasis py-4">暂无评论</td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" @update:model-value="loadComments" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { SiteConfig } from '@server/lib/site-config-schema'
import { api } from '../server'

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

const tab = ref<'all' | CommentStatus>('all')
const page = ref(1)
const size = 20
const comments = ref<CommentItem[]>([])
const totalPages = ref(0)
const loading = ref(true)
const configLoading = ref(true)
const configSaving = ref(false)
const moderation = ref<'instant' | 'review'>('instant')
const siteConfig = ref<SiteConfig | null>(null)
const notice = ref('')
const noticeType = ref<'success' | 'error'>('success')

async function loadComments() {
  loading.value = true
  const query: { page: string; size: string; status?: CommentStatus } = {
    page: String(page.value),
    size: String(size),
  }
  if (tab.value !== 'all') query.status = tab.value
  const res = await api.comments.manage.$get({ query })
  if (res.ok) {
    const data = await res.json()
    comments.value = data.comments as CommentItem[]
    totalPages.value = Math.ceil(data.total / size)
  }
  loading.value = false
}

async function loadConfig() {
  configLoading.value = true
  const res = await api['site-config'].$get()
  if (res.ok) {
    siteConfig.value = await res.json()
    moderation.value = siteConfig.value.comments.moderation
  } else {
    showNotice('站点配置加载失败', 'error')
  }
  configLoading.value = false
}

async function saveModeration() {
  if (!siteConfig.value) return
  configSaving.value = true
  const next = {
    ...siteConfig.value,
    comments: { moderation: moderation.value },
  }
  const res = await api['site-config'].$put({ json: next })
  if (res.ok) {
    siteConfig.value = await res.json()
    showNotice('审核模式已保存', 'success')
  } else {
    showNotice('审核模式保存失败', 'error')
  }
  configSaving.value = false
}

async function setStatus(comment: CommentItem, status: CommentStatus) {
  const res = await api.comments[':id'].status.$put({
    param: { id: comment.id },
    json: { status },
  })
  if (res.ok) {
    showNotice(status === 'APPROVED' ? '评论已通过' : '评论已隐藏', 'success')
    await loadComments()
  } else {
    showNotice('操作失败', 'error')
  }
}

async function remove(comment: CommentItem) {
  if (!confirm(`确认删除 ${comment.name} 的评论？其下所有回复也会被删除。`)) return
  const res = await api.comments[':id'].$delete({ param: { id: comment.id } })
  if (res.ok) {
    showNotice('评论已删除', 'success')
    await loadComments()
  } else {
    showNotice('删除失败', 'error')
  }
}

function formatDate(raw: string) {
  return new Date(raw).toLocaleString('zh-CN')
}

function showNotice(message: string, type: 'success' | 'error') {
  notice.value = message
  noticeType.value = type
}

watch(tab, () => {
  page.value = 1
  loadComments()
})

onMounted(() => {
  loadComments()
  loadConfig()
})
</script>

<style scoped>
.moderation-setting {
  width: min(420px, 50vw);
}

.moderation-setting .v-select {
  min-width: 230px;
}

.comment-content-cell {
  max-width: 340px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 800px) {
  .moderation-setting {
    width: auto;
    max-width: 55%;
  }
}
</style>
