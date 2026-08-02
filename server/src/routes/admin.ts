import { Hono } from 'hono'
import { authMiddleware } from '../middleware/auth.js'
import { clearMemCache, memCacheStats } from '../lib/mem-cache.js'

const admin = new Hono()
  .get('/cache', authMiddleware, (c) => {
    return c.json(memCacheStats())
  })
  .delete('/cache', authMiddleware, (c) => {
    clearMemCache()
    return c.json({ success: true })
  })
  .delete('/cache/:namespace', authMiddleware, (c) => {
    clearMemCache(c.req.param('namespace'))
    return c.json({ success: true })
  })

export default admin
