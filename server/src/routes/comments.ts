import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { CommentStatus } from '../../generated/prisma/enums.js'
import { gravatarHash } from '../lib/gravatar.js'
import { prisma } from '../lib/prisma.js'
import { getSiteConfig } from '../lib/site-config.js'
import { authMiddleware } from '../middleware/auth.js'

/**
 * 补全网站协议：没有 scheme 时加上 https://。
 * @param raw 用户填写的网站
 * @returns 带协议的地址；空输入仍为空串
 */
function ensureWebsiteHref(raw: string) {
  const value = raw.trim()
  if (!value) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return value
  return `https://${value}`
}

const optionalWebsite = z
  .string()
  .trim()
  .max(512)
  .optional()
  .transform((value) => {
    if (!value) return undefined
    return ensureWebsiteHref(value)
  })
  .pipe(z.string().url().max(512).optional())

const createCommentSchema = z.object({
  postId: z.string().min(1).max(25),
  name: z.string().trim().min(1).max(64),
  email: z.string().trim().email().max(128).optional(),
  website: optionalWebsite,
  content: z.string().trim().min(1).max(5000),
  parentId: z.string().min(1).max(25).optional(),
})

const statusSchema = z.object({
  status: z.enum([CommentStatus.PENDING, CommentStatus.APPROVED]),
})

const batchStatusSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  status: z.enum([CommentStatus.PENDING, CommentStatus.APPROVED]),
})

const batchDeleteSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
})

const adminReplySchema = z.object({
  content: z.string().trim().min(1).max(5000),
})

const publicCommentSelect = {
  id: true,
  name: true,
  email: true,
  website: true,
  content: true,
  status: true,
  postId: true,
  parentId: true,
  parent: { select: { id: true, name: true } },
  createdAt: true,
} as const

/**
 * 去掉邮箱明文，只保留 Gravatar 哈希。
 * @param comment 含 email 的评论行
 * @returns 公开评论字段，email 替换为 emailHash
 */
function toPublicComment<T extends { email: string | null }>(comment: T) {
  const { email, ...rest } = comment
  return { ...rest, emailHash: gravatarHash(email) }
}

/** 收集指定评论及其所有层级的回复 ID，用于可靠地级联删除整棵评论树。 */
async function collectCommentTreeIds(rootId: string) {
  const ids = [rootId]
  let parentIds = [rootId]
  while (parentIds.length) {
    const children = await prisma.comment.findMany({
      where: { parentId: { in: parentIds } },
      select: { id: true },
    })
    parentIds = children.map((child) => child.id)
    ids.push(...parentIds)
  }
  return ids
}

/**
 * 收集若干楼层下已通过审核的全部回复 ID（含楼层自身）。
 * @param rootIds 顶级评论 ID
 */
async function collectApprovedThreadIds(rootIds: string[]) {
  const ids = [...rootIds]
  let parentIds = rootIds
  while (parentIds.length) {
    const children = await prisma.comment.findMany({
      where: { parentId: { in: parentIds }, status: CommentStatus.APPROVED },
      select: { id: true },
    })
    parentIds = children.map((child) => child.id)
    ids.push(...parentIds)
  }
  return ids
}

const comments = new Hono()
  .get('/manage', authMiddleware, async (c) => {
    const page = Math.max(1, Number(c.req.query('page') ?? 1))
    const size = Math.min(100, Math.max(1, Number(c.req.query('size') ?? 20)))
    const requestedStatus = c.req.query('status')
    const search = c.req.query('search')?.trim()
    const postId = c.req.query('postId') || undefined
    const status =
      requestedStatus === CommentStatus.PENDING ||
      requestedStatus === CommentStatus.APPROVED
        ? requestedStatus
        : undefined
    const where = {
      ...(status && { status }),
      ...(postId && { postId }),
      ...(search && {
        OR: [
          { content: { contains: search } },
          { name: { contains: search } },
          { email: { contains: search } },
        ],
      }),
    }

    const [items, total, pendingCount] = await Promise.all([
      prisma.comment.findMany({
        where,
        include: {
          post: { select: { id: true, title: true, slug: true } },
          parent: { select: { id: true, name: true, content: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
      prisma.comment.count({ where }),
      prisma.comment.count({ where: { status: CommentStatus.PENDING } }),
    ])

    return c.json({ comments: items, total, pendingCount, page, size })
  })
  .get(
    '/',
    zValidator(
      'query',
      z.object({
        postId: z.string().min(1).max(25),
        page: z.coerce.number().int().min(1).default(1),
        size: z.coerce.number().int().min(1).max(100).default(20),
      }),
    ),
    async (c) => {
      const { postId, page, size } = c.req.valid('query')
      const rootWhere = {
        postId,
        status: CommentStatus.APPROVED,
        parentId: null,
      }

      const [roots, total] = await Promise.all([
        prisma.comment.findMany({
          where: rootWhere,
          select: { id: true },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * size,
          take: size,
        }),
        prisma.comment.count({ where: rootWhere }),
      ])

      const rootIds = roots.map((root) => root.id)
      const items = rootIds.length
        ? await prisma.comment.findMany({
            where: { id: { in: await collectApprovedThreadIds(rootIds) } },
            select: publicCommentSelect,
            orderBy: { createdAt: 'asc' },
          })
        : []

      return c.json({ comments: items.map(toPublicComment), total, page, size })
    },
  )
  .post('/', zValidator('json', createCommentSchema), async (c) => {
    const data = c.req.valid('json')
    const post = await prisma.post.findFirst({
      where: { id: data.postId, published: true },
      select: { id: true },
    })
    if (!post) return c.json({ error: 'not_found' }, 404)

    if (data.parentId) {
      const parent = await prisma.comment.findFirst({
        where: { id: data.parentId, postId: data.postId },
        select: { id: true },
      })
      if (!parent) return c.json({ error: 'invalid_parent' }, 400)
    }

    const config = await getSiteConfig()
    const status =
      config.comments.moderation === 'review'
        ? CommentStatus.PENDING
        : CommentStatus.APPROVED
    const comment = await prisma.comment.create({
      data: {
        ...data,
        email: data.email || null,
        website: data.website || null,
        parentId: data.parentId || null,
        status,
      },
      select: publicCommentSelect,
    })
    return c.json(toPublicComment(comment), 201)
  })
  .put(
    '/batch-status',
    authMiddleware,
    zValidator('json', batchStatusSchema),
    async (c) => {
      const { ids, status } = c.req.valid('json')
      const result = await prisma.comment.updateMany({
        where: { id: { in: ids } },
        data: { status },
      })
      return c.json({ count: result.count })
    },
  )
  .delete(
    '/batch',
    authMiddleware,
    zValidator('json', batchDeleteSchema),
    async (c) => {
      const { ids } = c.req.valid('json')
      const allIds = new Set<string>()
      for (const id of ids) {
        for (const treeId of await collectCommentTreeIds(id)) {
          allIds.add(treeId)
        }
      }
      const result = await prisma.comment.deleteMany({
        where: { id: { in: Array.from(allIds) } },
      })
      return c.json({ count: result.count })
    },
  )
  .post(
    '/:id/reply',
    authMiddleware,
    zValidator('json', adminReplySchema),
    async (c) => {
      const parentId = c.req.param('id')
      const { content } = c.req.valid('json')
      const target = await prisma.comment.findUnique({
        where: { id: parentId },
        select: { id: true, postId: true },
      })
      if (!target) return c.json({ error: '评论不存在' }, 404)

      const user = c.get('user')
      const config = await getSiteConfig()
      const replyName = user.displayName || config.nickname || user.username

      const created = await prisma.comment.create({
        data: {
          postId: target.postId,
          parentId: target.id,
          name: replyName,
          email: user.email || null,
          content,
          status: CommentStatus.APPROVED,
        },
        include: {
          post: { select: { id: true, title: true, slug: true } },
          parent: { select: { id: true, name: true, content: true } },
        },
      })
      return c.json(created, 201)
    },
  )
  .put(
    '/:id/status',
    authMiddleware,
    zValidator('json', statusSchema),
    async (c) => {
      const comment = await prisma.comment.update({
        where: { id: c.req.param('id') },
        data: c.req.valid('json'),
      })
      return c.json(comment)
    },
  )
  .delete('/:id', authMiddleware, async (c) => {
    const ids = await collectCommentTreeIds(c.req.param('id'))
    const result = await prisma.comment.deleteMany({ where: { id: { in: ids } } })
    if (!result.count) return c.json({ error: 'not_found' }, 404)
    return c.json({ success: true })
  })

export default comments
