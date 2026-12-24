<script setup lang="ts">
import { useRoute } from 'vue-router'
import Normal from './components/frame/Normal.vue'
import { useMainStore } from './store/mainStore'

interface NavItem {
  title: string
  icon: string
  to: string
  matchPrefix?: string[]
  badge?: () => number
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const route = useRoute()
const mainStore = useMainStore()

const navGroups: NavGroup[] = [
  {
    label: '工作台',
    items: [
      { title: '概览', icon: 'mdi-view-dashboard-outline', to: '/' },
    ],
  },
  {
    label: '内容管理',
    items: [
      { title: '文章管理', icon: 'mdi-file-document-multiple-outline', to: '/posts', matchPrefix: ['/posts'] },
      {
        title: '评论管理',
        icon: 'mdi-comment-multiple-outline',
        to: '/comments',
        badge: () => mainStore.pendingCommentsCount,
      },
      {
        title: '分类、标签与系列',
        icon: 'mdi-tag-multiple-outline',
        to: '/taxonomy',
        matchPrefix: ['/taxonomy', '/series'],
      },
      { title: '友链管理', icon: 'mdi-link-variant', to: '/friends' },
      { title: '图床', icon: 'mdi-image-multiple-outline', to: '/images' },
    ],
  },
  {
    label: '站点外观',
    items: [
      { title: '个人页', icon: 'mdi-account-box-outline', to: '/profile' },
      { title: '图标包', icon: 'mdi-emoticon-outline', to: '/icon-packs' },
      { title: '站点设置', icon: 'mdi-cog-outline', to: '/setting' },
    ],
  },
  {
    label: '系统维护',
    items: [
      { title: '后台设置', icon: 'mdi-tune-variant', to: '/admin' },
    ],
  },
]

function isActive(item: NavItem): boolean {
  if (item.to === '/') return route.path === '/'
  if (route.path === item.to) return true
  return (item.matchPrefix ?? []).some((prefix) => route.path.startsWith(`${prefix}/`))
}
</script>

<template>
  <Normal>
    <template #drawer="{ rail }">
      <div class="drawer-nav py-2">
        <template v-for="(group, gIndex) in navGroups" :key="group.label">
          <v-divider v-if="gIndex > 0" class="my-2" />
          <div v-if="!rail" class="nav-group-label text-caption text-medium-emphasis">
            {{ group.label }}
          </div>
          <v-list density="compact" nav class="py-0">
            <v-list-item
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              :active="isActive(item)"
              :prepend-icon="item.icon"
              :title="item.title"
              color="primary"
              rounded="md"
            >
              <template v-if="item.badge && item.badge() > 0" #append>
                <v-badge
                  :content="item.badge() > 99 ? '99+' : item.badge()"
                  color="warning"
                  inline
                />
              </template>
            </v-list-item>
          </v-list>
        </template>
      </div>
    </template>
  </Normal>
</template>

<style scoped>
.drawer-nav {
  height: 100%;
  overflow-y: auto;
}

.nav-group-label {
  padding: 4px 16px 6px;
  font-size: 0.72rem !important;
  font-weight: 600;
  letter-spacing: 0.04em;
  opacity: 0.6;
}
</style>
