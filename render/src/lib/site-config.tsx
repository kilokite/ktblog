import {
  createContext,
  createEffect,
  createResource,
  useContext,
  type Accessor,
  type JSX,
} from 'solid-js'
import { isServer } from 'solid-js/web'
import type { SiteConfig } from '@server/lib/site-config-schema'
import { useApi } from './api'

const DEFAULT_THEME_ACCENT = '#3a6bff'
const THEME_ACCENT_HEX = /^#[0-9a-fA-F]{6}$/

function createEmptySiteConfig(): SiteConfig {
  return {
    siteName: '',
    nickname: '',
    avatarUrl: '',
    description: '',
    footerText: '',
    customHtml: '',
    comments: { moderation: 'instant' },
    renderUi: {
      hero: { title: '', subtitle: '', backgroundUrl: '', accentText: '', accentColor: '' },
      nav: { brandLabel: '', links: [] },
      footer: {
        links: [],
        brand: { type: 'text', text: '', color: '', imageUrl: '' },
        gradientBar: { enabled: true, preset: 'rainbow' },
      },
      sidebar: {
        cards: { profile: true, nowPlaying: true, featuredLink: true, tagPool: true, toc: true },
        cardOrder: ['profile', 'nowPlaying', 'featuredLink', 'tagPool', 'toc'],
        nowPlayingLabel: '',
        playlist: [],
        featuredLink: { title: '', description: '' },
        badges: [],
      },
      pages: {
        archive: { title: '', countTemplate: '', yearImages: [] },
        profile: { backgroundUrl: '', description: '', content: [] },
      },
      messages: { noPosts: '', postNotFound: '' },
      theme: { accent: DEFAULT_THEME_ACCENT },
    },
  }
}

/**
 * 将站点主题色写入 document，驱动 --accent 及派生 token。
 * @param accent 6 位 hex 主题色
 */
function applyThemeAccent(accent: string) {
  if (isServer || !THEME_ACCENT_HEX.test(accent)) return
  document.documentElement.style.setProperty('--accent', accent)
  let meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('name', 'theme-color')
    document.head.appendChild(meta)
  }
  meta.setAttribute('content', accent)
}

const SiteConfigContext = createContext<Accessor<SiteConfig>>()

export function useSiteConfig() {
  const ctx = useContext(SiteConfigContext)
  if (!ctx) throw new Error('Missing SiteConfigProvider')
  return ctx
}

export function SiteConfigProvider(props: {
  initialConfig?: SiteConfig
  children: JSX.Element
}) {
  const api = useApi()
  const empty = createEmptySiteConfig()
  // SSR：服务端会传入 initialConfig，这里直接使用，不会发起网络请求。
  // CSR hydrate：initialConfig 为空，组件挂载后会请求一次 /site-config。
  const [siteConfig] = createResource(
    async () => {
      if (typeof window === 'undefined' && props.initialConfig) {
        return props.initialConfig
      }
      const res = await api['site-config'].$get()
      if (!res.ok) return props.initialConfig ?? empty
      return res.json()
    },
    { initialValue: props.initialConfig ?? empty },
  )

  // 资源仍在加载时不要用占位默认色盖掉 SSR 已写入的 --accent
  createEffect(() => {
    if (siteConfig.loading) return
    applyThemeAccent(siteConfig().renderUi.theme.accent)
  })

  return (
    <SiteConfigContext.Provider value={siteConfig}>
      {props.children}
    </SiteConfigContext.Provider>
  )
}
