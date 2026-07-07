import fs from 'node:fs/promises'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from '@hono/node-server/serve-static'
import api from './routes/index.js'
import { createRenderHandler, distDir } from './ssr.js'
import { getIconContentType, resolveIconFile } from './lib/icon-packs.js'

const app = new Hono()

app.use('*', cors())

app.use('/assets/*', serveStatic({ root: distDir }))
app.use('/favicon.svg', serveStatic({ root: distDir }))
app.use('/icons.svg', serveStatic({ root: distDir }))

app.get('/icon-packs/:pack/:file', async (c) => {
  const filePath = await resolveIconFile(c.req.param('pack'), c.req.param('file'))
  if (!filePath) return c.notFound()

  const body = await fs.readFile(filePath)
  return c.body(body, 200, {
    'Content-Type': getIconContentType(c.req.param('file')),
    'Cache-Control': 'public, max-age=86400',
  })
})

app.route('/api', api)

app.get('*', createRenderHandler(app))

export default app
