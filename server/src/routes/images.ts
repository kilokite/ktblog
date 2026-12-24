import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { authMiddleware } from '../middleware/auth.js'
import {
  imageBedConfigSchema,
  getImageBedConfig,
  updateImageBedConfig,
  isImageBedConfigured,
  createOssClient,
  createUploadSignature,
  buildPublicUrl,
  type ImageBedConfig,
} from '../lib/image-bed.js'

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
})

const batchDeleteSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
})

const presignBodySchema = z.object({
  filename: z.string().min(1).max(512),
  mimeType: z.string().regex(/^image\//, 'only image files are allowed'),
})

/** 直传完成后登记数据库记录所需的元信息 */
const completeBodySchema = z.object({
  key: z.string().min(1).max(1024),
  filename: z.string().min(1).max(512),
  mimeType: z.string().regex(/^image\//),
  size: z.number().int().positive(),
  width: z.number().int().positive().nullable().default(null),
  height: z.number().int().positive().nullable().default(null),
})

interface ImageRow {
  id: string
  key: string
  filename: string
  mimeType: string
  size: number
  width: number | null
  height: number | null
  createdAt: Date
}

/** 给数据库行附加按当前配置拼接的对外 URL */
function withUrl(config: ImageBedConfig, row: ImageRow) {
  return { ...row, url: buildPublicUrl(config, row.key) }
}

const images = new Hono()
  .use(authMiddleware)
  .get('/config', async (c) => c.json(await getImageBedConfig()))
  .put(
    '/config',
    zValidator('json', imageBedConfigSchema.partial()),
    async (c) => c.json(await updateImageBedConfig(c.req.valid('json'))),
  )
  .get('/', zValidator('query', listQuerySchema), async (c) => {
    const { page, size, search } = c.req.valid('query')
    const config = await getImageBedConfig()
    const where = search ? { filename: { contains: search } } : {}
    const [rows, total] = await Promise.all([
      prisma.image.findMany({
        where,
        skip: (page - 1) * size,
        take: size,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      prisma.image.count({ where }),
    ])
    return c.json({
      items: rows.map((row) => withUrl(config, row)),
      total,
      page,
      size,
    })
  })
  .post('/presign', zValidator('json', presignBodySchema), async (c) => {
    const config = await getImageBedConfig()
    if (!isImageBedConfigured(config)) {
      return c.json({ error: '尚未配置 OSS 图床，请先在「后台设置 → 图床」中完成配置' }, 400)
    }

    const { filename, mimeType } = c.req.valid('json')
    return c.json(createUploadSignature(config, filename, mimeType))
  })
  .post('/', zValidator('json', completeBodySchema), async (c) => {
    const config = await getImageBedConfig()
    const { key, filename, mimeType, size, width, height } = c.req.valid('json')
    const image = await prisma.image.create({
      data: { key, filename, mimeType, size, width, height },
    })
    return c.json(withUrl(config, image), 201)
  })
  .delete('/batch', zValidator('json', batchDeleteSchema), async (c) => {
    const { ids } = c.req.valid('json')
    const targets = await prisma.image.findMany({ where: { id: { in: ids } } })
    if (!targets.length) return c.json({ count: 0 })

    const config = await getImageBedConfig()
    if (isImageBedConfigured(config)) {
      const client = createOssClient(config)
      await Promise.allSettled(
        targets.map((img) =>
          client.delete(img.key).catch((err) => {
            console.warn(`failed to delete oss object ${img.key}:`, err)
          }),
        ),
      )
    }

    const result = await prisma.image.deleteMany({
      where: { id: { in: targets.map((img) => img.id) } },
    })
    return c.json({ count: result.count })
  })
  .delete('/:id', async (c) => {
    const image = await prisma.image.findUnique({
      where: { id: c.req.param('id') },
    })
    if (!image) return c.json({ error: 'not found' }, 404)

    const config = await getImageBedConfig()
    if (isImageBedConfigured(config)) {
      // OSS 侧删除失败不阻断，保证数据库记录可清理
      try {
        await createOssClient(config).delete(image.key)
      } catch (err) {
        console.warn(`failed to delete oss object ${image.key}:`, err)
      }
    }

    await prisma.image.delete({ where: { id: image.id } })
    return c.json({ success: true })
  })

export default images
