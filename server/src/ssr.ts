import fs from 'node:fs'
import path from 'node:path'
import type { Hono } from 'hono'
import type { Context } from 'hono'
import { solid_render, generateHydrationScript } from '@ktblog/render/server'
import { getSiteConfig } from './lib/site-config.js'
import { DEFAULT_THEME_ACCENT, isThemeAccentHex } from './lib/site-config-schema.js'
import { inc, add } from './lib/stats.js'
import { escapeHtml } from './lib/utils.js'

const distDir = path.resolve(import.meta.dirname, '../../render/dist/client')
const templatePath = path.join(distDir, 'index.html')

let cachedTemplate = ''
let cachedMtime = -1

function readTemplate(): string {
  const mtime = fs.statSync(templatePath).mtimeMs
  if (mtime !== cachedMtime) {
    cachedTemplate = fs.readFileSync(templatePath, 'utf-8')
    cachedMtime = mtime
  }
  return cachedTemplate
}

export function createRenderHandler(app: Hono) {
  return async (c: Context) => {
    const renderStart = performance.now()
    const parsed = new URL(c.req.url)
    const url = `${parsed.pathname}${parsed.search}`
    const siteConfig = await getSiteConfig()
    const accent = isThemeAccentHex(siteConfig.renderUi.theme.accent)
      ? siteConfig.renderUi.theme.accent
      : DEFAULT_THEME_ACCENT
    const safeAccent = escapeHtml(accent)
    const safeTitle = escapeHtml(siteConfig.siteName)
    const template = readTemplate()

    try {
      const ssrHtml = await solid_render(
        (input, init) => Promise.resolve(app.request(input as string, init)),
        url,
        siteConfig,
      )
      const elapsed = performance.now() - renderStart
      inc('ssr_render')
      add('ssr_render_ms', elapsed)
      console.log(`render${c.req.url}: ${elapsed.toFixed(2)}ms`)

      const page = template
        .replace(/<html\b([^>]*)>/, (_, attrs: string) => `<html${attrs} style="--accent: ${safeAccent}">`)
        .replace(/<title>.*?<\/title>/, () => `<title>${safeTitle}</title>`)
        .replace('</head>', () => `<meta name="theme-color" content="${safeAccent}" />${generateHydrationScript()}</head>`)
        .replace('<div id="root"></div>', () => `<div id="root">${ssrHtml}</div>`)
      return c.html(page)
    } catch (err) {
      console.error(`SSR render failed for ${url}:`, err)
      const fallback = template
        .replace(/<html\b([^>]*)>/, (_, attrs: string) => `<html${attrs} style="--accent: ${safeAccent}">`)
        .replace(/<title>.*?<\/title>/, () => `<title>${safeTitle}</title>`)
        .replace('</head>', () => `<meta name="theme-color" content="${safeAccent}" /></head>`)
      return c.html(fallback, 500)
    }
  }
}

export { distDir }
