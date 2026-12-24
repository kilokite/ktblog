import { createApp } from 'vue'
import 'vue-sonner/style.css'
import './style.css'
import App from './App.vue'

import { createPinia } from 'pinia'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import '@mdi/font/css/materialdesignicons.css'
import routes from '~pages'
import { createRouter, createWebHistory } from 'vue-router'

const savedTheme = localStorage.getItem('ktblog_console_theme') === 'light' ? 'light' : 'dark'

const vuetify = createVuetify({
  components,
  directives,
  icons: {
    defaultSet: 'mdi',
  },
  defaults: {
    VBtn: {
      style: 'text-transform: none; letter-spacing: normal;',
    },
    VTooltip: {
      openDelay: 250,
    },
  },
  theme: {
    defaultTheme: savedTheme,
    themes: {
      dark: {
        dark: true,
        colors: {
          primary: '#4C8DFF',
          secondary: '#2563EB',
          surface: '#111111',
          background: '#111111',
          'surface-variant': '#2B2D33',
          'on-surface-variant': '#F3F4F6',
          'surface-light': '#1B1B1E',
        },
      },
      light: {
        dark: false,
        colors: {
          primary: '#2962FF',
          secondary: '#1565C0',
          surface: '#FFFFFF',
          background: '#FFFFFF',
          'surface-variant': '#27272A',
          'on-surface-variant': '#FFFFFF',
          'surface-light': '#F4F5F7',
        },
      },
    },
  },
})

const ROUTE_TITLES: [RegExp, string][] = [
  [/^\/$/, '概览'],
  [/^\/posts\/new$/, '新建文章'],
  [/^\/posts\/.+/, '编辑文章'],
  [/^\/posts$/, '文章管理'],
  [/^\/comments$/, '评论管理'],
  [/^\/taxonomy$/, '分类、标签与系列'],
  [/^\/series\/.+/, '系列管理'],
  [/^\/friends$/, '友链管理'],
  [/^\/images$/, '图床'],
  [/^\/profile$/, '个人页'],
  [/^\/icon-packs$/, '图标包'],
  [/^\/setting$/, '站点设置'],
  [/^\/admin$/, '后台设置'],
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.afterEach((to) => {
  const match = ROUTE_TITLES.find(([pattern]) => pattern.test(to.path))
  document.title = match ? `${match[1]} - KTBlog 管理后台` : 'KTBlog 管理后台'
})

const pinia = createPinia()
const app = createApp(App)

app.use(pinia)
app.use(vuetify)
app.use(router)
app.mount('#app')
