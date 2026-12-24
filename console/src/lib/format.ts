import { serverOrigin } from '../server'

const objectKeys = new WeakMap<object, number>()
let nextObjectKey = 1

/**
 * 为任意对象生成稳定的本地唯一键，用于 vuedraggable / v-for 避免渲染错位，且不污染业务数据。
 * @param item 列表条目对象
 * @returns 该对象在内存生命周期内不变的数字标识
 */
export function getStableKey(item: object): number {
  let key = objectKeys.get(item)
  if (!key) {
    key = nextObjectKey++
    objectKeys.set(item, key)
  }
  return key
}

/**
 * 从失败的 fetch Response 中提取可读错误消息。
 * @param res 接口响应对象
 * @param fallback 无法解析具体原因时的回退文案
 * @returns 适合展示给用户的错误提示
 */
export async function extractErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  try {
    const contentType = res.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      const body = (await res.json()) as Record<string, unknown>
      if (typeof body.error === 'string' && body.error.trim()) {
        return body.error
      }
      if (typeof body.message === 'string' && body.message.trim()) {
        return body.message
      }
    }
  } catch {
    // 忽略 JSON 解析失败，回退默认提示
  }
  return fallback
}

/**
 * 将标题或名称转换为 URL 友好的 slug。
 * @param text 原始名称或标题
 * @returns 规范化后的 slug 字符串
 */
export function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/[^\w\u4e00-\u9fff-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * 格式化日期时间为紧凑中文显示。
 * @param raw ISO 时间字符串
 * @returns 形如 2026/05/01 14:30 的文本；空值返回 —
 */
export function formatDateTime(raw: string | null | undefined): string {
  if (!raw) return '—'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * 将时间格式化为相对描述（如「3 分钟前」），超过 7 天回退日期。
 * @param raw ISO 时间字符串
 * @returns 相对时间或简短日期
 */
export function formatRelativeTime(raw: string | null | undefined): string {
  if (!raw) return '—'
  const ts = new Date(raw).getTime()
  if (Number.isNaN(ts)) return '—'
  const diffSec = Math.floor((Date.now() - ts) / 1000)
  if (diffSec < 60) return '刚刚'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`
  if (diffSec < 7 * 86400) return `${Math.floor(diffSec / 86400)} 天前`
  return new Date(ts).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

/**
 * 将字节数格式化为可读容量单位。
 * @param bytes 字节数
 * @returns 形如 1.2 MB 的字符串
 */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/**
 * 为列表展示拼接缩略图 URL。SVG / GIF / 站内图标等保持原地址不变。
 * @param url 原图对外访问地址
 * @param size 目标方形缩略图边长（像素）
 * @returns 适合列表网格展示的缩略图 URL
 */
export function thumbUrl(url: string, size = 360): string {
  if (!url) return url
  const clean = url.split('?')[0] ?? url
  if (
    url.startsWith('/') ||
    url.startsWith('data:') ||
    /\.(svg|gif|ico)$/i.test(clean)
  ) {
    return url
  }
  if (url.includes('x-oss-process=')) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}x-oss-process=image/resize,m_fill,w_${size},h_${size}/format,webp`
}

/**
 * 拼接前台博客页面完整地址，用于在新标签页预览。
 * @param path 前台相对路径（以 / 开头）
 * @returns 完整 URL
 */
export function frontUrl(path = '/'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${serverOrigin}${normalized}`
}
