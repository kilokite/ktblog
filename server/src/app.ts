import fs from 'node:fs'
import path from 'node:path'
import { Hono } from 'hono'
import type { Context } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from '@hono/node-server/serve-static'
import api from './routes/index.js'
import { createRenderHandler, distDir } from './ssr.js'
import { iconPacksDir, isSafeName, normalizeHexColor, colorizeSvg } from './lib/icon-packs.js'

const ICON_CONTENT_TYPES: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
}

const app = new Hono()

app.use('*', cors())

app.use('/assets/*', serveStatic({ root: distDir }))
app.get('/assets/*', (c) => c.notFound())
app.use('/favicon.svg', serveStatic({ root: distDir }))
app.use('/icons.svg', serveStatic({ root: distDir }))
app.use('/avatar.png', serveStatic({ root: distDir }))

/**
 * 返回图标包内的图标文件，segments 为包名后的路径段（文件名，或分组名 + 文件名）。
 * SVG 支持 ?color=xxx 染色（hex，可省略 #）。
 */
function serveIcon(c: Context, segments: string[]) {
  if (segments.some((s) => !isSafeName(s))) return c.notFound()

  const file = segments[segments.length - 1]
  const filePath = path.join(iconPacksDir, ...segments)
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return c.notFound()

  const contentType = ICON_CONTENT_TYPES[path.extname(file).toLowerCase()]
  if (!contentType) return c.notFound()

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=86400',
  }

  const color = c.req.query('color')
  if (contentType === 'image/svg+xml' && color) {
    const normalized = normalizeHexColor(color)
    if (!normalized) return c.json({ error: 'invalid color' }, 400)
    return c.body(colorizeSvg(fs.readFileSync(filePath, 'utf-8'), normalized), 200, headers)
  }

  return c.body(fs.readFileSync(filePath), 200, headers)
}

app.get('/icon-packs/:pack/:file', (c) =>
  serveIcon(c, [c.req.param('pack'), c.req.param('file')]),
)

app.get('/icon-packs/:pack/:group/:file', (c) =>
  serveIcon(c, [c.req.param('pack'), c.req.param('group'), c.req.param('file')]),
)

app.route('/api', api)

app.get('*', createRenderHandler(app))

export default app
