<template>
  <v-app>
    <template v-if="mainStore.authenticated">
      <v-app-bar flat height="56" class="console-topbar">
        <v-tooltip :text="drawerToggleTitle" location="bottom">
          <template #activator="{ props: tip }">
            <v-btn
              v-bind="tip"
              :icon="drawerToggleIcon"
              variant="text"
              density="comfortable"
              class="ml-1"
              @click="toggleDrawer"
            />
          </template>
        </v-tooltip>

        <router-link to="/" class="brand-link ml-1">
          <img class="brand-logo" :src="logoSrc" alt="KTBlog" height="24" />
        </router-link>

        <v-spacer />

        <slot name="bar" />

        <v-btn
          variant="tonal"
          size="small"
          class="mr-2 d-none d-md-inline-flex"
          prepend-icon="mdi-magnify"
          @click="paletteOpen = true"
        >
          快速跳转
          <span class="shortcut-hint ml-2">Ctrl K</span>
        </v-btn>

        <v-btn
          icon="mdi-magnify"
          variant="text"
          size="small"
          class="d-md-none"
          title="快速跳转 (Ctrl+K)"
          @click="paletteOpen = true"
        />

        <v-tooltip text="打开博客前台" location="bottom">
          <template #activator="{ props: tip }">
            <v-btn
              v-bind="tip"
              icon="mdi-open-in-new"
              variant="text"
              size="small"
              :href="frontHomeUrl"
              target="_blank"
              rel="noopener noreferrer"
            />
          </template>
        </v-tooltip>

        <v-tooltip
          :text="mainStore.themeMode === 'dark' ? '切换浅色主题' : '切换深色主题'"
          location="bottom"
        >
          <template #activator="{ props: tip }">
            <v-btn
              v-bind="tip"
              :icon="mainStore.themeMode === 'dark' ? 'mdi-weather-sunny' : 'mdi-weather-night'"
              variant="text"
              size="small"
              @click="toggleTheme"
            />
          </template>
        </v-tooltip>

        <v-tooltip text="退出登录" location="bottom">
          <template #activator="{ props: tip }">
            <v-btn
              v-bind="tip"
              icon="mdi-logout"
              variant="text"
              size="small"
              class="mr-1"
              @click="handleLogout"
            />
          </template>
        </v-tooltip>
      </v-app-bar>

      <v-navigation-drawer
        v-model="drawerOpen"
        :permanent="!isMobile"
        :temporary="isMobile"
        :rail="!isMobile && rail"
        :width="228"
        class="console-drawer"
      >
        <slot name="drawer" :rail="!isMobile && rail" />
      </v-navigation-drawer>

      <v-main class="console-main">
        <slot />
        <router-view v-slot="{ Component }">
          <transition name="page-fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </v-main>

      <CommandPalette v-model="paletteOpen" />
    </template>

    <Auth v-else />

    <ConfirmDialog />
    <Toaster position="top-right" :theme="mainStore.themeMode" rich-colors />
  </v-app>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay, useTheme } from 'vuetify'
import { Toaster, toast } from 'vue-sonner'
import Auth from '../compose/Auth.vue'
import CommandPalette from '../compose/CommandPalette.vue'
import ConfirmDialog from '../ConfirmDialog.vue'
import { confirmDialog } from '../../composables/useConfirm'
import { frontUrl } from '../../lib/format'
import { useMainStore } from '../../store/mainStore'
import logoLight from '../../../../share_assets/logo.svg?url'
import logoDark from '../../../../share_assets/logo_dark.svg?url'

const RAIL_STORAGE_KEY = 'ktblog_console_rail'

const mainStore = useMainStore()
const theme = useTheme()
const display = useDisplay()
const route = useRoute()

/** 仅在宽度小于 960px 时切换为临时抽屉，桌面端常驻展示 */
const isMobile = computed(() => display.smAndDown.value)
const mobileDrawer = ref(false)
const rail = ref(localStorage.getItem(RAIL_STORAGE_KEY) === '1')
const paletteOpen = ref(false)
const frontHomeUrl = frontUrl('/')

/** 桌面端始终保持打开，避免 v-model=false 把 permanent 抽屉藏出视口 */
const drawerOpen = computed({
  get: () => (isMobile.value ? mobileDrawer.value : true),
  set: (val: boolean) => {
    if (isMobile.value) mobileDrawer.value = val
  },
})

const logoSrc = computed(() =>
  theme.global.current.value.dark ? logoDark : logoLight,
)

const drawerToggleIcon = computed(() => {
  if (isMobile.value) return 'mdi-menu'
  return rail.value ? 'mdi-menu-open' : 'mdi-menu'
})

const drawerToggleTitle = computed(() => {
  if (isMobile.value) return '打开导航菜单'
  return rail.value ? '展开侧边栏' : '收起侧边栏'
})

function toggleDrawer() {
  if (isMobile.value) {
    mobileDrawer.value = !mobileDrawer.value
  } else {
    rail.value = !rail.value
    localStorage.setItem(RAIL_STORAGE_KEY, rail.value ? '1' : '0')
  }
}

function toggleTheme() {
  mainStore.toggleThemeMode()
  theme.global.name.value = mainStore.themeMode
}

async function handleLogout() {
  const ok = await confirmDialog({
    title: '退出登录',
    message: '确定要退出当前管理后台会话吗？',
    confirmText: '退出登录',
    confirmColor: 'error',
  })
  if (!ok) return
  await mainStore.logout()
  toast.success('已退出登录')
}

function onGlobalKeydown(e: KeyboardEvent) {
  if (!mainStore.authenticated) return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    paletteOpen.value = !paletteOpen.value
  }
}

watch(
  () => mainStore.authenticated,
  (authed) => {
    if (authed) mainStore.fetchPendingComments()
  },
  { immediate: true },
)

watch(
  () => route.path,
  () => {
    if (isMobile.value) mobileDrawer.value = false
  },
)

onMounted(() => {
  theme.global.name.value = mainStore.themeMode
  window.addEventListener('keydown', onGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<style scoped>
.console-topbar {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-background)) !important;
}

.console-drawer {
  background: rgb(var(--v-theme-background)) !important;
}

.console-main {
  min-height: 100vh;
}

.brand-link {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
}

.brand-logo {
  display: block;
  height: 24px;
  width: auto;
}

.shortcut-hint {
  font-size: 0.72rem;
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  opacity: 0.65;
}
</style>
