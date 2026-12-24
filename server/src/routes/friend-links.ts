import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { authMiddleware } from '../middleware/auth.js'

/** 贴纸：位置与宽度均为相对卡片尺寸的百分比（0-100），rotate 为角度 */
const stickerSchema = z.object({
  url: z.string().min(1).max(512),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  rotate: z.number().optional(),
})

/** 卡片外观配置，整体存入 friend_links.card JSON 列 */
const cardSchema = z.object({
  // 主题色（hex），用于主题色汇总卡圆点，也是下方各颜色未自定义时的默认来源
  color: z.string().min(1).max(32),
  // solid=色块卡（主题色背景+头像） / plain=白底大字卡（主题色文字）
  style: z.enum(['solid', 'plain']),
  // 以下颜色均可选，留空时按 style 从主题色推导默认值
  backgroundColor: z.string().max(32).optional(),
  nameColor: z.string().max(32).optional(),
  descriptionColor: z.string().max(32).optional(),
  urlBarColor: z.string().max(32).optional(),
  avatarUrl: z.string().max(512).optional(),
  backgroundUrl: z.string().max(512).optional(),
  sticker: stickerSchema.optional(),
})

export type FriendLinkCard = z.infer<typeof cardSchema>

const body = z.object({
  name: z.string().min(1).max(128),
  url: z.string().min(1).max(512),
  description: z.string().max(255).optional(),
  card: cardSchema,
  sortOrder: z.number().int().optional(),
})

interface FriendLinkRow {
  id: string
  name: string
  url: string
  description: string | null
  card: unknown
  sortOrder: number
}

/** 把数据库行中的 card JSON 还原为带类型的结构 */
function parseRow(row: FriendLinkRow) {
  const { card, ...rest } = row
  return { ...rest, card: cardSchema.parse(card) }
}

const reorderBody = z.object({
  ids: z.array(z.string().min(1)).min(1),
})

const friendLinks = new Hono()
  .get('/', async (c) => {
    const list = await prisma.friendLink.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    })
    return c.json(list.map(parseRow))
  })
  .post('/', authMiddleware, zValidator('json', body), async (c) => {
    const data = c.req.valid('json')
    const link = await prisma.friendLink.create({
      data: { ...data, description: data.description || null },
    })
    return c.json(parseRow(link), 201)
  })
  .put('/reorder', authMiddleware, zValidator('json', reorderBody), async (c) => {
    const { ids } = c.req.valid('json')
    await prisma.$transaction(
      ids.map((id, sortOrder) =>
        prisma.friendLink.update({
          where: { id },
          data: { sortOrder },
        }),
      ),
    )
    return c.json({ success: true })
  })
  .put('/:id', authMiddleware, zValidator('json', body.partial()), async (c) => {
    const data = c.req.valid('json')
    const link = await prisma.friendLink.update({
      where: { id: c.req.param('id') },
      data: {
        ...data,
        description:
          data.description === undefined ? undefined : data.description || null,
      },
    })
    return c.json(parseRow(link))
  })
  .delete('/:id', authMiddleware, async (c) => {
    await prisma.friendLink.delete({ where: { id: c.req.param('id') } })
    return c.json({ success: true })
  })

export default friendLinks
