/* @refresh reload */
import './index.scss'
import { hydrate, render } from 'solid-js/web'
import { Router } from '@solidjs/router'
import { ApiProvider } from './lib/api'
import App from './App'
import { SiteConfigProvider } from './lib/site-config'
import { Routes } from './routes'
import { initColorScheme } from './lib/color-scheme'
import { initOverlayScrollbars } from './lib/overlay-scrollbar'

const root = document.getElementById('root')!

// 滚动条初始化不放进组件树：客户端独有的组件会让 hydration key
// 与服务端渲染结果错位，导致水合失败、路由 transition 卡死
const app = () => (
  <ApiProvider>
    <SiteConfigProvider>
      <Router root={App}>
        <Routes />
      </Router>
    </SiteConfigProvider>
  </ApiProvider>
)

if ('_$HY' in window && root.childNodes.length > 0) {
  hydrate(app, root)
} else {
  render(app, root)
}

initColorScheme()
initOverlayScrollbars()
