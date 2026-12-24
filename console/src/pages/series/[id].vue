<template>
  <div class="console-page">
    <div class="console-page-header">
      <div class="d-flex align-center">
        <v-tooltip text="返回分类与系列" location="bottom">
          <template #activator="{ props: tip }">
            <v-btn
              v-bind="tip"
              icon="mdi-arrow-left"
              variant="text"
              class="mr-2"
              @click="router.push('/taxonomy')"
            />
          </template>
        </v-tooltip>
        <div>
          <div class="console-page-title">{{ series?.title ?? '系列管理' }}</div>
          <div class="console-page-subtitle">
            {{ series?.description || `共 ${posts.length} 篇文章，拖动左侧手柄调整阅读顺序` }}
          </div>
        </div>
      </div>

      <div class="d-flex align-center ga-2">
        <v-btn
          v-if="orderDirty"
          variant="text"
          size="small"
          @click="resetOrder"
        >
          撤销排序
        </v-btn>
        <v-btn
          v-if="posts.length > 1"
          :variant="orderDirty ? 'flat' : 'tonal'"
          :color="orderDirty ? 'primary' : undefined"
          prepend-icon="mdi-content-save-outline"
          :loading="savingOrder"
          :disabled="!orderDirty"
          @click="saveOrder"
        >
          {{ orderDirty ? '保存排序' : '排序已同步' }}
        </v-btn>
        <v-btn color="primary" prepend-icon="mdi-plus" @click="selectorOpen = true">
          添加文章
        </v-btn>
      </div>
    </div>

    <v-divider />
    <v-progress-linear v-if="loading" indeterminate class="mt-1" />

    <v-table v-else density="comfortable" class="console-table">
      <thead>
        <tr>
          <th style="width: 72px">排序</th>
          <th>文章</th>
          <th style="width: 100px">状态</th>
          <th style="width: 120px">操作</th>
        </tr>
      </thead>
      <draggable v-model="posts" tag="tbody" item-key="id" handle=".drag-handle">
        <template #item="{ element: post, index }">
          <tr>
            <td>
              <div class="d-flex align-center">
                <v-icon class="drag-handle text-medium-emphasis" size="small">
                  mdi-drag-vertical
                </v-icon>
                <span class="text-caption text-medium-emphasis ml-1 tabular-nums">
                  {{ index + 1 }}
                </span>
              </div>
            </td>
            <td>
              <router-link class="post-link font-weight-medium" :to="`/posts/${post.id}`">
                {{ post.title }}
              </router-link>
              <div class="text-caption text-medium-emphasis">/{{ post.slug }}</div>
            </td>
            <td>
              <v-chip size="x-small" :color="post.published ? 'success' : undefined" variant="tonal">
                {{ post.published ? '已发布' : '草稿' }}
              </v-chip>
            </td>
            <td>
              <div class="d-flex align-center">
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

                <v-tooltip text="从系列移除" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-link-variant-off"
                      size="small"
                      variant="text"
                      color="error"
                      @click="removePost(post)"
                    />
                  </template>
                </v-tooltip>
              </div>
            </td>
          </tr>
        </template>
      </draggable>
      <tbody v-if="!posts.length">
        <tr>
          <td colspan="4" class="text-center text-medium-emphasis py-8">
            暂无文章，点击右上角「添加文章」选择已有文章
          </td>
        </tr>
      </tbody>
    </v-table>

    <PostSelector
      v-model="selectorOpen"
      :exclude-ids="posts.map((post) => post.id)"
      @select="addPost"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import draggable from 'vuedraggable'
import PostSelector from '../../components/selector/PostSelector.vue'
import { confirmDialog } from '../../composables/useConfirm'
import { useUnsavedGuard } from '../../composables/useUnsavedGuard'
import { extractErrorMessage, frontUrl } from '../../lib/format'
import { api } from '../../server'

type SeriesPost = {
  id: string
  title: string
  slug: string
  published: boolean
  seriesOrder: number | null
}

type SeriesDetail = {
  id: string
  title: string
  slug: string
  description: string | null
}

const route = useRoute()
const router = useRouter()
const seriesId = route.params.id as string
const series = ref<SeriesDetail | null>(null)
const posts = ref<SeriesPost[]>([])
const savedOrderIds = ref<string[]>([])
const loading = ref(true)
const savingOrder = ref(false)
const selectorOpen = ref(false)

const orderDirty = computed(() => {
  const current = posts.value.map((p) => p.id)
  return current.join(',') !== savedOrderIds.value.join(',')
})

useUnsavedGuard(orderDirty, '系列文章排序尚未保存，确定要离开吗？')

async function load() {
  loading.value = true
  try {
    const res = await api.series[':id'].$get({ param: { id: seriesId } })
    if (!res.ok) {
      toast.error(await extractErrorMessage(res, '系列不存在或加载失败'))
      router.push('/taxonomy')
      return
    }
    const data = await res.json()
    series.value = data
    posts.value = data.posts
    savedOrderIds.value = data.posts.map((p: SeriesPost) => p.id)
  } catch {
    toast.error('网络异常，加载失败')
  } finally {
    loading.value = false
  }
}

function resetOrder() {
  const map = new Map(posts.value.map((p) => [p.id, p]))
  posts.value = savedOrderIds.value
    .map((id) => map.get(id))
    .filter((p): p is SeriesPost => Boolean(p))
}

async function addPost(post: { id: string }) {
  try {
    const res = await api.series[':id'].posts.$post({
      param: { id: seriesId },
      json: { postId: post.id },
    })
    if (res.ok) {
      toast.success('已添加到系列')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '添加失败'))
    }
  } catch {
    toast.error('网络异常，添加失败')
  }
}

async function removePost(post: SeriesPost) {
  const ok = await confirmDialog({
    title: '确认移除',
    message: `确认从系列中移除「${post.title}」？文章本身不会被删除。`,
    confirmText: '移除',
    confirmColor: 'error',
  })
  if (!ok) return
  try {
    const res = await api.series[':id'].posts[':postId'].$delete({
      param: { id: seriesId, postId: post.id },
    })
    if (res.ok) {
      toast.success('已从系列移除')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '移除失败'))
    }
  } catch {
    toast.error('网络异常，移除失败')
  }
}

async function saveOrder() {
  savingOrder.value = true
  try {
    const res = await api.series[':id'].posts.$put({
      param: { id: seriesId },
      json: { postIds: posts.value.map((post) => post.id) },
    })
    if (res.ok) {
      toast.success('排序已保存')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '排序保存失败'))
    }
  } catch {
    toast.error('网络异常，排序保存失败')
  } finally {
    savingOrder.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.drag-handle {
  cursor: grab;
}

.post-link {
  color: inherit;
  text-decoration: none;
}

.post-link:hover {
  color: rgb(var(--v-theme-primary));
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
