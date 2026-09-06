<template>
  <div class="pa-4">
    <div class="d-flex align-center mb-4">
      <v-btn icon="mdi-arrow-left" variant="text" @click="$router.push('/taxonomy')" />
      <div class="ml-2">
        <div class="text-h6">{{ series?.title ?? '系列管理' }}</div>
        <div v-if="series?.description" class="text-caption text-medium-emphasis">
          {{ series.description }}
        </div>
      </div>
      <v-spacer />
      <v-btn
        v-if="posts.length > 1"
        variant="outlined"
        prepend-icon="mdi-content-save"
        :loading="savingOrder"
        class="mr-2"
        @click="saveOrder"
      >
        保存排序
      </v-btn>
      <v-btn color="primary" prepend-icon="mdi-plus" @click="selectorOpen = true">
        添加文章
      </v-btn>
    </div>

    <v-divider />
    <v-progress-linear v-if="loading" indeterminate class="mt-2" />

    <v-table v-else density="compact">
      <thead>
        <tr>
          <th style="width: 56px">排序</th>
          <th>文章</th>
          <th style="width: 100px">状态</th>
          <th style="width: 80px">操作</th>
        </tr>
      </thead>
      <draggable v-model="paged" tag="tbody" item-key="id" handle=".drag-handle">
        <template #item="{ element: post, index }">
          <tr>
            <td>
              <v-icon class="drag-handle text-medium-emphasis" size="small">
                mdi-drag-horizontal-variant
              </v-icon>
              <span class="text-caption ml-1">{{ (page - 1) * pageSize + index + 1 }}</span>
            </td>
            <td>
              <a class="post-link" @click.prevent="$router.push(`/posts/${post.id}`)">
                {{ post.title }}
              </a>
              <div class="text-caption text-medium-emphasis">/{{ post.slug }}</div>
            </td>
            <td>
              <v-chip size="x-small" :color="post.published ? 'success' : undefined" variant="tonal">
                {{ post.published ? '已发布' : '草稿' }}
              </v-chip>
            </td>
            <td>
              <v-btn
                icon="mdi-link-variant-off"
                size="small"
                variant="text"
                color="error"
                @click="removePost(post)"
              />
            </td>
          </tr>
        </template>
      </draggable>
      <tbody v-if="!posts.length">
        <tr>
          <td colspan="4" class="text-center text-medium-emphasis py-6">
            暂无文章，点击“添加文章”选择已有文章
          </td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="!loading && totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" />
    </div>

    <PostSelector
      v-model="selectorOpen"
      :exclude-ids="posts.map((post) => post.id)"
      @select="addPost"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import draggable from 'vuedraggable'
import PostSelector from '../../components/selector/PostSelector.vue'
import { useClientPage } from '../../composables/useClientPage'
import { confirmDialog } from '../../composables/useConfirm'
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
const { page, pageSize, totalPages, paged } = useClientPage(posts)
const loading = ref(true)
const savingOrder = ref(false)
const selectorOpen = ref(false)

async function load() {
  loading.value = true
  const res = await api.series[':id'].$get({ param: { id: seriesId } })
  if (!res.ok) {
    router.push('/taxonomy')
    return
  }
  const data = await res.json()
  series.value = data
  posts.value = data.posts
  loading.value = false
}

async function addPost(post: { id: string }) {
  const res = await api.series[':id'].posts.$post({
    param: { id: seriesId },
    json: { postId: post.id },
  })
  if (res.ok) {
    toast.success('已添加到系列')
    load()
  } else {
    toast.error('添加失败')
  }
}

async function removePost(post: SeriesPost) {
  const ok = await confirmDialog({
    title: '确认移除',
    message: `确认从系列中移除「${post.title}」？`,
    confirmText: '移除',
    confirmColor: 'error',
  })
  if (!ok) return
  const res = await api.series[':id'].posts[':postId'].$delete({
    param: { id: seriesId, postId: post.id },
  })
  if (res.ok) {
    toast.success('已从系列移除')
    load()
  } else {
    toast.error('移除失败')
  }
}

async function saveOrder() {
  savingOrder.value = true
  const res = await api.series[':id'].posts.$put({
    param: { id: seriesId },
    json: { postIds: posts.value.map((post) => post.id) },
  })
  savingOrder.value = false
  if (res.ok) {
    toast.success('排序已保存')
    load()
  } else {
    toast.error('排序保存失败')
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
  cursor: pointer;
  text-decoration: none;
}

.post-link:hover {
  color: rgb(var(--v-theme-primary));
}
</style>
