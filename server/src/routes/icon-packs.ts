import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { authMiddleware } from '../middleware/auth.js'
import { installPack, listIcons, listPacks, removePack, isSafeName } from '../lib/icon-packs.js'

const iconsQuery = z.object({
  /** 分组名（包内一级子文件夹）；不传时返回根目录图标与分组列表 */
  group: z.string().optional(),
})

const iconPacks = new Hono()
  .get('/', authMiddleware, (c) => {
    return c.json(listPacks())
  })
  .get('/:name/icons', authMiddleware, zValidator('query', iconsQuery), (c) => {
    const name = c.req.param('name')
    if (!isSafeName(name)) return c.json({ error: 'invalid pack name' }, 400)
    const { group } = c.req.valid('query')
    return c.json(listIcons(name, group))
  })
  .post('/:name/install', authMiddleware, async (c) => {
    const name = c.req.param('name')
    try {
      const iconCount = await installPack(name)
      return c.json({ success: true, iconCount })
    } catch (e) {
      return c.json({ error: e instanceof Error ? e.message : 'install failed' }, 400)
    }
  })
  .delete('/:name', authMiddleware, (c) => {
    const name = c.req.param('name')
    if (!isSafeName(name)) return c.json({ error: 'invalid pack name' }, 400)
    removePack(name)
    return c.json({ success: true })
  })

export default iconPacks
