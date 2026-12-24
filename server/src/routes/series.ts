import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { authMiddleware } from '../middleware/auth.js'

const body = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1).max(180),
  description: z.string().max(512).optional(),
})

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === 'P2002'
  )
}

const addPostBody = z.object({
  postId: z.string().min(1),
})

const reorderPostsBody = z.object({
  postIds: z.array(z.string().min(1)),
})

const series = new Hono()
  .get('/', async (c) => {
    const list = await prisma.series.findMany({
      orderBy: { title: 'asc' },
      include: {
        _count: { select: { posts: { where: { published: true } } } },
      },
    })
    return c.json(list.map(({ _count, ...item }) => ({
      ...item,
      postCount: _count.posts,
    })))
  })
  .get('/:id', authMiddleware, async (c) => {
    const item = await prisma.series.findUnique({
      where: { id: c.req.param('id') },
      include: {
        posts: {
          select: {
            id: true,
            title: true,
            slug: true,
            published: true,
            seriesOrder: true,
            createdAt: true,
          },
          orderBy: [{ seriesOrder: 'asc' }, { createdAt: 'asc' }],
        },
      },
    })
    if (!item) return c.json({ error: 'not_found' }, 404)
    return c.json(item)
  })
  .post('/', authMiddleware, zValidator('json', body), async (c) => {
    const data = c.req.valid('json')
    try {
      const item = await prisma.series.create({
        data: { ...data, description: data.description || null },
      })
      return c.json(item, 201)
    } catch (err) {
      if (isUniqueViolation(err)) {
        return c.json({ error: '系列 Slug 已存在' }, 409)
      }
      throw err
    }
  })
  .post('/:id/posts', authMiddleware, zValidator('json', addPostBody), async (c) => {
    const seriesId = c.req.param('id')
    const { postId } = c.req.valid('json')
    const last = await prisma.post.aggregate({
      where: { seriesId },
      _max: { seriesOrder: true },
    })
    const post = await prisma.post.update({
      where: { id: postId },
      data: { seriesId, seriesOrder: (last._max.seriesOrder ?? -1) + 1 },
    })
    return c.json(post)
  })
  .put('/:id/posts', authMiddleware, zValidator('json', reorderPostsBody), async (c) => {
    const seriesId = c.req.param('id')
    const { postIds } = c.req.valid('json')
    const count = await prisma.post.count({
      where: { id: { in: postIds }, seriesId },
    })
    if (count !== postIds.length) return c.json({ error: 'invalid_posts' }, 400)

    if (postIds.length) {
      await prisma.$transaction(
        postIds.map((id, seriesOrder) => prisma.post.update({
          where: { id },
          data: { seriesOrder },
        })),
      )
    }
    return c.json({ success: true })
  })
  .delete('/:id/posts/:postId', authMiddleware, async (c) => {
    const result = await prisma.post.updateMany({
      where: {
        id: c.req.param('postId'),
        seriesId: c.req.param('id'),
      },
      data: { seriesId: null, seriesOrder: null },
    })
    if (!result.count) return c.json({ error: 'not_found' }, 404)
    return c.json({ success: true })
  })
  .put('/:id', authMiddleware, zValidator('json', body.partial()), async (c) => {
    const data = c.req.valid('json')
    try {
      const item = await prisma.series.update({
        where: { id: c.req.param('id') },
        data: {
          ...data,
          description: data.description === undefined ? undefined : data.description || null,
        },
      })
      return c.json(item)
    } catch (err) {
      if (isUniqueViolation(err)) {
        return c.json({ error: '系列 Slug 已存在' }, 409)
      }
      throw err
    }
  })
  .delete('/:id', authMiddleware, async (c) => {
    const id = c.req.param('id')
    await prisma.$transaction([
      prisma.post.updateMany({
        where: { seriesId: id },
        data: { seriesId: null, seriesOrder: null },
      }),
      prisma.series.delete({ where: { id } }),
    ])
    return c.json({ success: true })
  })

export default series
