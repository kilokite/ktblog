import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import solid from 'vite-plugin-solid'

const renderRoot = fileURLToPath(new URL('.', import.meta.url))
const lucideIcon = path.resolve(renderRoot, 'src/lib/lucide-icon.tsx')

/**
 * 把 lucide-solid 内部的 Icon 换成不用 Dynamic 的实现。
 * 相对路径 `../Icon` 对 alias 匹配不到，需要在 resolveId 里拦。
 */
function replaceLucideIcon(): Plugin {
  return {
    name: 'replace-lucide-icon',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id !== '../Icon' && id !== './Icon' && id !== '../Icon.jsx' && id !== './Icon.jsx') return
      if (!importer?.includes('lucide-solid')) return
      return lucideIcon
    },
  }
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [replaceLucideIcon(), solid({ ssr: true })],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
      '/icon-packs': 'http://localhost:3000',
    },
  },
  ssr: {
    noExternal: ['lucide-solid'],
  },
  build: {
    outDir: isSsrBuild ? 'dist/server' : 'dist/client',
    copyPublicDir: !isSsrBuild,
    cssCodeSplit: false,
    emptyOutDir: true,
  },
}))
