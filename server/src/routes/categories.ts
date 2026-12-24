import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { authMiddleware } from '../middleware/auth.js'

const body = z.object({
  name: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  // 展示颜色（hex），空字符串表示未设置，存储为 null
  color: z.string().max(32).optional(),
})

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === 'P2002'
  )
}

const categories = new Hono()
  .get('/', async (c) => {
    const list = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        // 仅统计已发布文章
        _count: { select: { posts: { where: { published: true } } } },
      },
    })
    return c.json(list.map(({ _count, ...cat }) => ({ ...cat, postCount: _count.posts })))
  })
  .post('/', authMiddleware, zValidator('json', body), async (c) => {
    const data = c.req.valid('json')
    try {
      const cat = await prisma.category.create({
        data: { ...data, color: data.color || null },
      })
      return c.json(cat, 201)
    } catch (err) {
      if (isUniqueViolation(err)) {
        return c.json({ error: '分类名称或 Slug 已存在' }, 409)
      }
      throw err
    }
  })
  .put('/:id', authMiddleware, zValidator('json', body.partial()), async (c) => {
    const data = c.req.valid('json')
    try {
      const cat = await prisma.category.update({
        where: { id: c.req.param('id') },
        data: {
          ...data,
          color: data.color === undefined ? undefined : data.color || null,
        },
      })
      return c.json(cat)
    } catch (err) {
      if (isUniqueViolation(err)) {
        return c.json({ error: '分类名称或 Slug 已存在' }, 409)
      }
      throw err
    }
  })
  .delete('/:id', authMiddleware, async (c) => {
    await prisma.category.delete({ where: { id: c.req.param('id') } })
    return c.json({ success: true })
  })

export default categories
