<template>
  <v-dialog
    :model-value="modelValue"
    max-width="560"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="palette-card">
      <div class="palette-input-wrap">
        <v-icon size="20" class="text-medium-emphasis mr-2">mdi-magnify</v-icon>
        <input
          ref="inputEl"
          v-model="query"
          type="text"
          class="palette-input"
          placeholder="搜索页面、操作或文章标题…"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @keydown.enter.prevent="executeActive"
          @keydown.esc.prevent="close"
        />
        <span class="palette-key">ESC</span>
      </div>

      <v-divider />

      <div class="palette-list">
        <template v-if="flatItems.length">
          <template v-for="group in groupedItems" :key="group.label">
            <div class="palette-group-title">{{ group.label }}</div>
            <button
              v-for="item in group.items"
              :key="item.id"
              type="button"
              class="palette-item"
              :class="{ 'palette-item--active': flatItems[activeIndex]?.id === item.id }"
              @mouseenter="activeIndex = indexOfItem(item.id)"
              @click="execute(item)"
            >
              <v-icon size="18" class="mr-3 text-medium-emphasis">{{ item.icon }}</v-icon>
              <div class="palette-item-body">
                <div class="palette-item-title">{{ item.title }}</div>
                <div v-if="item.subtitle" class="palette-item-sub">{{ item.subtitle }}</div>
              </div>
              <v-chip
                v-if="item.badge"
                size="x-small"
                variant="tonal"
                :color="item.badgeColor"
              >
                {{ item.badge }}
              </v-chip>
            </button>
          </template>
        </template>
        <div v-else class="text-center text-medium-emphasis py-8 text-body-2">
          {{ searching ? '搜索文章中…' : '没有匹配结果' }}
        </div>
      </div>

      <v-divider />

      <div class="palette-footer text-caption text-medium-emphasis">
        <span><span class="palette-key">↑</span><span class="palette-key">↓</span> 选择</span>
        <span><span class="palette-key">Enter</span> 打开</span>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTheme } from 'vuetify'
import { frontUrl } from '../../lib/format'
import { api } from '../../server'
import { useMainStore } from '../../store/mainStore'

interface PaletteItem {
  id: string
  group: string
  title: string
  subtitle?: string
  icon: string
  keywords?: string
  badge?: string
  badgeColor?: string
  action: () => void
}

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const router = useRouter()
const theme = useTheme()
const mainStore = useMainStore()

const inputEl = ref<HTMLInputElement | null>(null)
const query = ref('')
const activeIndex = ref(0)
const searching = ref(false)
const matchedPosts = ref<
  { id: string; title: string; slug: string; published: boolean }[]
>([])

let timer: ReturnType<typeof setTimeout> | undefined

function close() {
  emit('update:modelValue', false)
}

function go(path: string) {
  close()
  router.push(path)
}

const staticItems = computed<PaletteItem[]>(() => [
  {
    id: 'action:new-post',
    group: '快捷操作',
    title: '新建文章',
    subtitle: '进入 Markdown 编辑器开始写作',
    icon: 'mdi-pencil-plus-outline',
    keywords: 'write new post create 写作 新建',
    action: () => go('/posts/new'),
  },
  {
    id: 'action:toggle-theme',
    group: '快捷操作',
    title: mainStore.themeMode === 'dark' ? '切换为浅色主题' : '切换为深色主题',
    icon: mainStore.themeMode === 'dark' ? 'mdi-weather-sunny' : 'mdi-weather-night',
    keywords: 'theme dark light 主题 暗色 浅色',
    action: () => {
      mainStore.toggleThemeMode()
      theme.global.name.value = mainStore.themeMode
      close()
    },
  },
  {
    id: 'action:open-front',
    group: '快捷操作',
    title: '打开博客前台',
    subtitle: frontUrl('/'),
    icon: 'mdi-open-in-new',
    keywords: 'blog front site 前台 预览',
    action: () => {
      window.open(frontUrl('/'), '_blank', 'noopener,noreferrer')
      close()
    },
  },
  { id: 'nav:home', group: '页面跳转', title: '概览', icon: 'mdi-view-dashboard-outline', keywords: 'home dashboard 首页 统计', action: () => go('/') },
  { id: 'nav:posts', group: '页面跳转', title: '文章管理', icon: 'mdi-file-document-multiple-outline', keywords: 'posts articles 文章 草稿', action: () => go('/posts') },
  { id: 'nav:comments', group: '页面跳转', title: '评论管理', icon: 'mdi-comment-multiple-outline', keywords: 'comments 评论 审核', action: () => go('/comments') },
  { id: 'nav:taxonomy', group: '页面跳转', title: '分类、标签与系列', icon: 'mdi-tag-multiple-outline', keywords: 'categories tags series 分类 标签 系列', action: () => go('/taxonomy') },
  { id: 'nav:friends', group: '页面跳转', title: '友链管理', icon: 'mdi-link-variant', keywords: 'friends links 友链', action: () => go('/friends') },
  { id: 'nav:images', group: '页面跳转', title: '图床', icon: 'mdi-image-multiple-outline', keywords: 'images oss 图床 上传', action: () => go('/images') },
  { id: 'nav:profile', group: '页面跳转', title: '个人页', icon: 'mdi-account-box-outline', keywords: 'profile 个人页', action: () => go('/profile') },
  { id: 'nav:icons', group: '页面跳转', title: '图标包', icon: 'mdi-emoticon-outline', keywords: 'icon packs 图标', action: () => go('/icon-packs') },
  { id: 'nav:setting', group: '页面跳转', title: '站点设置', icon: 'mdi-cog-outline', keywords: 'settings site config 站点 设置 主题色', action: () => go('/setting') },
  { id: 'nav:admin', group: '页面跳转', title: '后台设置', icon: 'mdi-tune-variant', keywords: 'admin cache oss password 缓存 图床 密码', action: () => go('/admin') },
])

const postItems = computed<PaletteItem[]>(() =>
  matchedPosts.value.map((post) => ({
    id: `post:${post.id}`,
    group: '文章',
    title: post.title,
    subtitle: `/${post.slug}`,
    icon: 'mdi-file-document-edit-outline',
    badge: post.published ? '已发布' : '草稿',
    badgeColor: post.published ? 'success' : undefined,
    action: () => go(`/posts/${post.id}`),
  })),
)

const filteredStatic = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return staticItems.value
  return staticItems.value.filter((item) => {
    const hay = `${item.title} ${item.subtitle ?? ''} ${item.keywords ?? ''}`.toLowerCase()
    return hay.includes(q)
  })
})

const groupedItems = computed(() => {
  const groups = new Map<string, PaletteItem[]>()
  for (const item of [...filteredStatic.value, ...postItems.value]) {
    const list = groups.get(item.group) ?? []
    list.push(item)
    groups.set(item.group, list)
  }
  return Array.from(groups.entries()).map(([label, items]) => ({ label, items }))
})

const flatItems = computed(() => groupedItems.value.flatMap((g) => g.items))

function indexOfItem(id: string) {
  return flatItems.value.findIndex((i) => i.id === id)
}

function move(delta: number) {
  if (!flatItems.value.length) return
  activeIndex.value = (activeIndex.value + delta + flatItems.value.length) % flatItems.value.length
}

function execute(item: PaletteItem) {
  item.action()
}

function executeActive() {
  const target = flatItems.value[activeIndex.value]
  if (target) target.action()
}

async function searchPosts(keyword: string) {
  if (!keyword) {
    matchedPosts.value = []
    return
  }
  searching.value = true
  try {
    const res = await api.posts.manage.$get({
      query: { page: '1', size: '6', search: keyword },
    })
    if (res.ok) {
      const data = await res.json()
      matchedPosts.value = data.posts
    }
  } catch {
    matchedPosts.value = []
  } finally {
    searching.value = false
  }
}

watch(query, (val) => {
  activeIndex.value = 0
  clearTimeout(timer)
  const trimmed = val.trim()
  if (!trimmed) {
    matchedPosts.value = []
    searching.value = false
    return
  }
  timer = setTimeout(() => searchPosts(trimmed), 220)
})

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      query.value = ''
      activeIndex.value = 0
      matchedPosts.value = []
      nextTick(() => inputEl.value?.focus())
    }
  },
)

onUnmounted(() => clearTimeout(timer))
</script>

<style scoped>
.palette-card {
  overflow: hidden;
}

.palette-input-wrap {
  display: flex;
  align-items: center;
  padding: 12px 16px;
}

.palette-input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
  font-size: 0.95rem;
}

.palette-list {
  max-height: 380px;
  overflow-y: auto;
  padding: 6px;
}

.palette-group-title {
  padding: 8px 10px 4px;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  opacity: 0.55;
}

.palette-item {
  width: 100%;
  display: flex;
  align-items: center;
  text-align: left;
  padding: 9px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.palette-item--active {
  background: rgba(var(--v-theme-primary), 0.14);
}

.palette-item-body {
  flex: 1;
  min-width: 0;
}

.palette-item-title {
  font-size: 0.875rem;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.palette-item-sub {
  font-size: 0.75rem;
  opacity: 0.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.palette-footer {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 14px;
}

.palette-key {
  display: inline-block;
  padding: 1px 6px;
  margin-right: 4px;
  border-radius: 4px;
  font-size: 0.7rem;
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  background: rgba(var(--v-theme-on-surface), 0.08);
  opacity: 0.8;
}
</style>
