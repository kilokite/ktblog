import { prisma } from './prisma.js'
import {
  siteConfigSchema,
  siteConfigPatchSchema,
  type SiteConfig,
  type SiteConfigPatch,
} from './site-config-schema.js'

export { siteConfigPatchSchema }

/** site_config 表中站点前台配置所在行的 key */
const SITE_KEY = 'site'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 递归合并普通对象；数组与基本类型以 patch 覆盖，undefined 字段跳过。
 * @param base 基础配置对象
 * @param patch 待合并的局部更新对象
 * @returns 合并后的新对象
 */
function deepMerge(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue
    const prev = result[key]
    if (isPlainObject(prev) && isPlainObject(value)) {
      result[key] = deepMerge(prev, value)
    } else {
      result[key] = value
    }
  }
  return result
}

export async function getSiteConfig(): Promise<SiteConfig> {
  const row = await prisma.siteConfig.findUnique({ where: { key: SITE_KEY } })
  return siteConfigSchema.parse(row?.data ?? {})
}

export async function updateSiteConfig(
  patch: SiteConfigPatch,
): Promise<SiteConfig> {
  const current = await getSiteConfig()
  const merged = deepMerge(
    current as unknown as Record<string, unknown>,
    patch as unknown as Record<string, unknown>,
  )
  const validated = siteConfigSchema.parse(merged)
  await prisma.siteConfig.upsert({
    where: { key: SITE_KEY },
    update: { data: validated },
    create: { key: SITE_KEY, data: validated },
  })
  return validated
}
