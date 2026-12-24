import { defineStore } from 'pinia'
import { api } from '../server'

export type ThemeMode = 'dark' | 'light'

const THEME_STORAGE_KEY = 'ktblog_console_theme'

function readInitialTheme(): ThemeMode {
  const saved = localStorage.getItem(THEME_STORAGE_KEY)
  return saved === 'light' ? 'light' : 'dark'
}

export const useMainStore = defineStore('main', {
  state: () => ({
    token: localStorage.getItem('token') as string | null,
    pendingCommentsCount: 0,
    themeMode: readInitialTheme() as ThemeMode,
  }),
  getters: {
    authenticated: (state) => !!state.token,
  },
  actions: {
    setToken(token: string | null) {
      this.token = token
      if (token) {
        localStorage.setItem('token', token)
      } else {
        localStorage.removeItem('token')
        this.pendingCommentsCount = 0
      }
    },
    setPendingCommentsCount(count: number) {
      this.pendingCommentsCount = Math.max(0, count)
    },
    setThemeMode(mode: ThemeMode) {
      this.themeMode = mode
      localStorage.setItem(THEME_STORAGE_KEY, mode)
    },
    toggleThemeMode() {
      this.setThemeMode(this.themeMode === 'dark' ? 'light' : 'dark')
    },
    /** 拉取待审核评论数，用于侧栏徽标展示 */
    async fetchPendingComments() {
      if (!this.token) return
      try {
        const res = await api.comments.manage.$get({
          query: { page: '1', size: '1', status: 'PENDING' },
        })
        if (res.ok) {
          const data = await res.json()
          this.pendingCommentsCount = data.pendingCount ?? data.total ?? 0
        }
      } catch {
        // 网络异常不阻断主界面渲染
      }
    },
    /** 吊销当前服务端 token 并清理本地登录态 */
    async logout() {
      try {
        if (this.token) {
          await api.auth.logout.$post()
        }
      } catch {
        // 即使网络异常也确保本地退出
      } finally {
        this.setToken(null)
      }
    },
  },
})
