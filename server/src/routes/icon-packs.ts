import { Hono } from 'hono'
import { authMiddleware } from '../middleware/auth.js'
import {
  installPack,
  listIcons,
  listPacks,
  removePack,
} from '../lib/icon-packs.js'

const iconPacks = new Hono()
  .get('/', authMiddleware, async (c) => {
    return c.json(await listPacks())
  })
  .get('/:name/icons', authMiddleware, async (c) => {
    try {
      const icons = await listIcons(c.req.param('name'))
      return c.json(icons)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'failed to list icons'
      return c.json({ error: message }, 400)
    }
  })
  .post('/:name/install', authMiddleware, async (c) => {
    try {
      const result = await installPack(c.req.param('name'))
      return c.json(result, 201)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'install failed'
      return c.json({ error: message }, 400)
    }
  })
  .delete('/:name', authMiddleware, async (c) => {
    try {
      await removePack(c.req.param('name'))
      return c.json({ success: true })
    } catch (e) {
      const message = e instanceof Error ? e.message : 'remove failed'
      return c.json({ error: message }, 400)
    }
  })

export default iconPacks
