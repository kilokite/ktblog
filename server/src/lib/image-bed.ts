import { randomBytes } from 'node:crypto'
import OSS from 'ali-oss'
import { z } from 'zod'
import { prisma } from './prisma.js'

/** site_config 表中图床配置所在行的 key */
const IMAGE_BED_KEY = 'image-bed'

export const imageBedConfigSchema = z.object({
  /** OSS 区域，如 oss-cn-hangzhou */
  region: z.string().max(64).default(''),
  bucket: z.string().max(128).default(''),
  accessKeyId: z.string().max(128).default(''),
  accessKeySecret: z.string().max(128).default(''),
  /** 对象 key 前缀，如 blog/ */
  pathPrefix: z.string().max(128).default(''),
  /** 自定义对外 URL 前缀（CDN 出口），如 https://cdn.example.com */
  customUrlPrefix: z.string().max(256).default(''),
})

export type ImageBedConfig = z.infer<typeof imageBedConfigSchema>

export async function getImageBedConfig(): Promise<ImageBedConfig> {
  const row = await prisma.siteConfig.findUnique({
    where: { key: IMAGE_BED_KEY },
  })
  return imageBedConfigSchema.parse(row?.data ?? {})
}

export async function updateImageBedConfig(
  patch: Partial<ImageBedConfig>,
): Promise<ImageBedConfig> {
  const current = await getImageBedConfig()
  const validated = imageBedConfigSchema.parse({ ...current, ...patch })
  await prisma.siteConfig.upsert({
    where: { key: IMAGE_BED_KEY },
    update: { data: validated },
    create: { key: IMAGE_BED_KEY, data: validated },
  })
  return validated
}

/** 上传/删除所必需的 OSS 连接字段是否已全部填写 */
export function isImageBedConfigured(config: ImageBedConfig): boolean {
  return Boolean(
    config.region && config.bucket && config.accessKeyId && config.accessKeySecret,
  )
}

export function createOssClient(config: ImageBedConfig): OSS {
  return new OSS({
    region: config.region,
    bucket: config.bucket,
    accessKeyId: config.accessKeyId,
    accessKeySecret: config.accessKeySecret,
    secure: true,
  })
}

/**
 * 生成 OSS object key：{pathPrefix}{yyyy}/{MM}/{随机id}.{原扩展名}
 * 不使用原文件名，避免重名覆盖与特殊字符问题。
 */
export function buildObjectKey(pathPrefix: string, filename: string): string {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dot = filename.lastIndexOf('.')
  const ext = dot >= 0 ? filename.slice(dot + 1).toLowerCase() : ''
  const id = randomBytes(8).toString('hex')
  const prefix = pathPrefix && !pathPrefix.endsWith('/') ? `${pathPrefix}/` : pathPrefix
  return `${prefix}${yyyy}/${mm}/${id}${ext ? `.${ext}` : ''}`
}

/**
 * 为前端直传生成 PUT 签名 URL。
 * @param config 图床配置
 * @param filename 原始文件名（仅用于推断扩展名）
 * @param mimeType 文件 MIME 类型，前端上传时必须携带相同的 Content-Type
 * @returns OSS object key 与限时（5 分钟）签名上传地址
 */
export function createUploadSignature(
  config: ImageBedConfig,
  filename: string,
  mimeType: string,
): { key: string; uploadUrl: string } {
  const key = buildObjectKey(config.pathPrefix, filename)
  const uploadUrl = createOssClient(config).signatureUrl(key, {
    method: 'PUT',
    expires: 300,
    'Content-Type': mimeType,
  })
  return { key, uploadUrl }
}

/**
 * 拼接对外访问 URL：配置了自定义前缀（CDN）时使用它，
 * 否则回退到 OSS 默认公网地址。
 */
export function buildPublicUrl(config: ImageBedConfig, key: string): string {
  if (config.customUrlPrefix) {
    return `${config.customUrlPrefix.replace(/\/+$/, '')}/${key}`
  }
  return `https://${config.bucket}.${config.region}.aliyuncs.com/${key}`
}
