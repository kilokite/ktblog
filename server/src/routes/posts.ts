import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { renderMarkdownCached } from '../lib/markdown/cache.js'
import { authMiddleware } from '../middleware/auth.js'
import { userPublicSelect } from '../lib/select.js'

const createSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1).max(180),
  content: z.string(),
  summary: z.string().nullable().optional(),
  coverUrl: z.string().nullable().optional(),
  published: z.boolean().optional(),
  categoryId: z.string().nullable().optional(),
  seriesId: z.string().nullable().optional(),
  seriesOrder: z.number().int().nullable().optional(),
  tagIds: z.array(z.string()).optional(),
})

const updateSchema = createSchema.partial()

/** 将可选字符串字段中的空串规范为 null，以便编辑时可清空已有值 */
function normalizeNullableText(value: string | null | undefined) {
  if (value === undefined) return undefined
  const trimmed = value?.trim() ?? ''
  return trimmed ? trimmed : null
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === 'P2002'
  )
}

/** 点赞 / 浏览接口的访客标识（客户端生成并持久化的 UUID） */
const visitorIdSchema = z.string().uuid()

/** 同一访客对同一文章的浏览去重窗口 */
const VIEW_DEDUP_MS = 24 * 60 * 60 * 1000

const publicAuthorSelect = { displayName: true } as const

const postInclude = {
  author: { select: userPublicSelect },
  category: true,
  tags: { include: { tag: true } },
  series: true,
}

const publicPostInclude = {
  author: { select: publicAuthorSelect },
  category: true,
  tags: { include: { tag: true } },
}

const listSelect = {
  id: true,
  title: true,
  slug: true,
  summary: true,
  coverUrl: true,
  published: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  viewCount: true,
  author: { select: userPublicSelect },
  category: true,
  series: { select: { id: true, title: true } },
  tags: { select: { tag: true } },
}

const publicListSelect = {
  id: true,
  title: true,
  slug: true,
  summary: true,
  coverUrl: true,
  publishedAt: true,
  createdAt: true,
  viewCount: true,
  author: { select: publicAuthorSelect },
  category: true,
  tags: { select: { tag: true } },
}

/**
 * 记录一次已发布文章的浏览。同一访客在去重窗口内只计一次。
 * @param postId 文章 id
 * @param visitorId 客户端持久化的访客 UUID
 * @returns 最新浏览量与本次是否计入；文章不存在或未发布时为 null
 */
async function recordPostView(postId: string, visitorId: string) {
  const post = await prisma.post.findFirst({
    where: { id: postId, published: true },
    select: { id: true, viewCount: true },
  })
  if (!post) return null

  const existing = await prisma.postView.findUnique({
    where: { postId_visitorId: { postId, visitorId } },
  })
  if (existing && Date.now() - existing.lastViewedAt.getTime() < VIEW_DEDUP_MS) {
    return { viewCount: post.viewCount, counted: false }
  }

  const [, updated] = await prisma.$transaction([
    prisma.postView.upsert({
      where: { postId_visitorId: { postId, visitorId } },
      create: { postId, visitorId },
      update: { lastViewedAt: new Date() },
    }),
    prisma.post.update({
      where: { id: postId },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true },
    }),
  ])

  return { viewCount: updated.viewCount, counted: true }
}

const posts = new Hono()
  .get('/manage', authMiddleware, async (c) => {
    const page = Math.max(1, Number(c.req.query('page') ?? 1))
    const size = Math.min(100, Math.max(1, Number(c.req.query('size') ?? 20)))
    const pub = c.req.query('published')
    const search = c.req.query('search')?.trim()
    const categoryId = c.req.query('categoryId') || undefined
    const tagId = c.req.query('tagId') || undefined
    const seriesId = c.req.query('seriesId') || undefined
    const sort = c.req.query('sort') ?? 'updatedAt'

    const where = {
      ...(pub !== undefined && { published: pub === 'true' }),
      ...(categoryId && { categoryId }),
      ...(tagId && { tags: { some: { tagId } } }),
      ...(seriesId && { seriesId }),
      ...(search && {
        OR: [
          { title: { contains: search } },
          { slug: { contains: search } },
        ],
      }),
    }

    const orderBy =
      sort === 'viewCount'
        ? ({ viewCount: 'desc' } as const)
        : sort === 'createdAt'
          ? ({ createdAt: 'desc' } as const)
          : sort === 'publishedAt'
            ? ([{ publishedAt: 'desc' }, { createdAt: 'desc' }] as const)
            : ({ updatedAt: 'desc' } as const)

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        select: listSelect,
        orderBy: orderBy as never,
        skip: (page - 1) * size,
        take: size,
      }),
      prisma.post.count({ where }),
    ])

    return c.json({ posts, total, page, size })
  })
  .get('/manage/:id', authMiddleware, async (c) => {
    const post = await prisma.post.findUnique({
      where: { id: c.req.param('id') },
      include: { ...postInclude, series: true },
    })
    if (!post) return c.json({ error: 'not_found' }, 404)
    return c.json(post)
  })
  .get('/', async (c) => {
    const page = Math.max(1, Number(c.req.query('page') ?? 1))
    const size = Math.min(100, Math.max(1, Number(c.req.query('size') ?? 20)))
    const categoryId = c.req.query('categoryId')
    const tagId = c.req.query('tagId')
    const seriesId = c.req.query('seriesId')

    const where = {
      published: true,
      ...(categoryId && { categoryId }),
      ...(tagId && { tags: { some: { tagId } } }),
      ...(seriesId && { seriesId }),
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        select: publicListSelect,
        orderBy: seriesId
          ? [{ seriesOrder: 'asc' }, { publishedAt: 'asc' }]
          : { publishedAt: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
      prisma.post.count({ where }),
    ])

    return c.json({ posts, total, page, size })
  })
  .get('/:slug', async (c) => {
    const post = await prisma.post.findFirst({
      where: { slug: c.req.param('slug'), published: true },
      include: { ...publicPostInclude, series: true },
    })
    if (!post) return c.json({ error: 'not_found' }, 404)

    const content = await renderMarkdownCached(post.content)

    if (!post.seriesId || !post.series) {
      return c.json({ ...post, content, series: null })
    }

    const seriesPosts = await prisma.post.findMany({
      where: { seriesId: post.seriesId, published: true },
      select: { id: true, title: true, slug: true },
      orderBy: [{ seriesOrder: 'asc' }, { createdAt: 'asc' }],
    })
    const index = seriesPosts.findIndex((item) => item.id === post.id)
    return c.json({
      ...post,
      content,
      series: {
        ...post.series,
        total: seriesPosts.length,
        index: index + 1,
        previous: index > 0 ? seriesPosts[index - 1] : null,
        next: index >= 0 && index < seriesPosts.length - 1 ? seriesPosts[index + 1] : null,
      },
    })
  })
  .get(
    '/:id/reactions',
    zValidator('query', z.object({ visitorId: visitorIdSchema.optional() })),
    async (c) => {
      const postId = c.req.param('id')
      const { visitorId } = c.req.valid('query')

      const [count, existing] = await Promise.all([
        prisma.reaction.count({ where: { postId } }),
        visitorId
          ? prisma.reaction.findUnique({
              where: { postId_visitorId: { postId, visitorId } },
            })
          : null,
      ])

      return c.json({ count, liked: !!existing })
    },
  )
  .post(
    '/:id/reactions',
    zValidator('json', z.object({ visitorId: visitorIdSchema })),
    async (c) => {
      const postId = c.req.param('id')
      const { visitorId } = c.req.valid('json')

      const post = await prisma.post.findFirst({
        where: { id: postId, published: true },
        select: { id: true },
      })
      if (!post) return c.json({ error: 'not_found' }, 404)

      const existing = await prisma.reaction.findUnique({
        where: { postId_visitorId: { postId, visitorId } },
      })
      if (existing) {
        await prisma.reaction.delete({
          where: { postId_visitorId: { postId, visitorId } },
        })
      } else {
        await prisma.reaction.create({ data: { postId, visitorId } })
      }

      const count = await prisma.reaction.count({ where: { postId } })
      return c.json({ count, liked: !existing })
    },
  )
  .post(
    '/:id/views',
    zValidator('json', z.object({ visitorId: visitorIdSchema })),
    async (c) => {
      const postId = c.req.param('id')
      const { visitorId } = c.req.valid('json')
      const result = await recordPostView(postId, visitorId)
      if (!result) return c.json({ error: 'not_found' }, 404)
      return c.json(result)
    },
  )
  .post('/', authMiddleware, zValidator('json', createSchema), async (c) => {
    const { tagIds, summary, coverUrl, ...fields } = c.req.valid('json')
    const user = c.get('user')

    try {
      const post = await prisma.post.create({
        data: {
          ...fields,
          summary: normalizeNullableText(summary) ?? null,
          coverUrl: normalizeNullableText(coverUrl) ?? null,
          authorId: user.id,
          publishedAt: fields.published ? new Date() : undefined,
          tags: tagIds?.length
            ? { createMany: { data: tagIds.map((tagId) => ({ tagId })) } }
            : undefined,
        },
        include: postInclude,
      })
      return c.json(post, 201)
    } catch (err) {
      if (isUniqueViolation(err)) {
        return c.json({ error: '文章 Slug 已存在，请更换后再保存' }, 409)
      }
      throw err
    }
  })
  .put('/:id', authMiddleware, zValidator('json', updateSchema), async (c) => {
    const id = c.req.param('id')
    const { tagIds, summary, coverUrl, ...fields } = c.req.valid('json')

    try {
      const post = await prisma.$transaction(async (tx) => {
        let publishedAt: Date | undefined
        if (fields.published === true) {
          const existing = await tx.post.findUnique({
            where: { id },
            select: { published: true, publishedAt: true },
          })
          if (existing && !existing.published && !existing.publishedAt) {
            publishedAt = new Date()
          }
        }

        if (tagIds) {
          await tx.postTag.deleteMany({ where: { postId: id } })
          if (tagIds.length) {
            await tx.postTag.createMany({
              data: tagIds.map((tagId) => ({ postId: id, tagId })),
            })
          }
        }

        return tx.post.update({
          where: { id },
          data: {
            ...fields,
            ...(summary !== undefined && { summary: normalizeNullableText(summary) }),
            ...(coverUrl !== undefined && { coverUrl: normalizeNullableText(coverUrl) }),
            publishedAt,
          },
          include: postInclude,
        })
      })

      return c.json(post)
    } catch (err) {
      if (isUniqueViolation(err)) {
        return c.json({ error: '文章 Slug 已存在，请更换后再保存' }, 409)
      }
      throw err
    }
  })
  .delete('/:id', authMiddleware, async (c) => {
    await prisma.post.delete({ where: { id: c.req.param('id') } })
    return c.json({ success: true })
  })

export default posts
