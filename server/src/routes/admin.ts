import { Hono } from 'hono'
import { CommentStatus } from '../../generated/prisma/enums.js'
import { authMiddleware } from '../middleware/auth.js'
import { clearMemCache, memCacheStats } from '../lib/mem-cache.js'
import { prisma } from '../lib/prisma.js'
import { snapshot } from '../lib/stats.js'

const admin = new Hono()
  .get('/overview', authMiddleware, async (c) => {
    const [
      postsPublished,
      postsDraft,
      commentsTotal,
      commentsPending,
      categories,
      tags,
      series,
      friendLinks,
      images,
      viewsAgg,
      recentPosts,
      pendingComments,
    ] = await Promise.all([
      prisma.post.count({ where: { published: true } }),
      prisma.post.count({ where: { published: false } }),
      prisma.comment.count(),
      prisma.comment.count({ where: { status: CommentStatus.PENDING } }),
      prisma.category.count(),
      prisma.tag.count(),
      prisma.series.count(),
      prisma.friendLink.count(),
      prisma.image.count(),
      prisma.post.aggregate({ _sum: { viewCount: true } }),
      prisma.post.findMany({
        take: 6,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          title: true,
          slug: true,
          published: true,
          viewCount: true,
          updatedAt: true,
          createdAt: true,
          category: { select: { id: true, name: true } },
        },
      }),
      prisma.comment.findMany({
        where: { status: CommentStatus.PENDING },
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          content: true,
          createdAt: true,
          post: { select: { id: true, title: true, slug: true } },
        },
      }),
    ])

    return c.json({
      counts: {
        postsTotal: postsPublished + postsDraft,
        postsPublished,
        postsDraft,
        commentsTotal,
        commentsPending,
        categories,
        tags,
        series,
        friendLinks,
        images,
        totalViews: viewsAgg._sum.viewCount ?? 0,
      },
      recentPosts,
      pendingComments,
      stats: snapshot(),
    })
  })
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
