/**
 * 将符号字段解析为图标地址。
 * 这很不优雅哈哈
 * AISHIT
 * @param symbol 符号值，图标固定链接（/icon-packs/ 开头）或普通文字
 * @returns 图标的完整 URL；非图标链接时返回 null
 */
export function symbolIconUrl(symbol: string) {
  if (!symbol.startsWith('/icon-packs/')) return null
  if (typeof window !== 'undefined' && import.meta.env.DEV) {
    return `http://localhost:3000${symbol}`
  }
  return symbol
}

/**
 * 从符号字段解析图标的显示尺寸。
 * @param symbol 符号值，图标固定链接可携带 ?size=lg 表示大表情
 * @returns 'lg'（大表情）或 'sm'（默认现状尺寸）
 */
export function symbolIconSize(symbol: string): 'sm' | 'lg' {
  if (!symbol.startsWith('/icon-packs/')) return 'sm'
  const query = symbol.split('?')[1]
  if (!query) return 'sm'
  return new URLSearchParams(query).get('size') === 'lg' ? 'lg' : 'sm'
}

/**
 * 将浏览量格式化为千分位数字。
 * @param count 浏览次数
 * @returns 如 `1,234`
 */
export function fmtCount(count: number) {
  return count.toLocaleString('zh-CN')
}

export function fmtDate(raw: string) {
  const d = new Date(raw)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y} / ${m} / ${day}`
}

/**
 * 将日期字符串格式化为中文社论风日期（如 `2026 年 9 月 6 日`）。
 * @param raw ISO 日期字符串
 * @returns 中文年月日文本
 */
export function fmtDateCN(raw: string) {
  const d = new Date(raw)
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

/**
 * 评论时间：同年显示月日与时刻，跨年补上年份。
 * @param raw ISO 时间
 * @returns 如 `08/22 21:04` 或 `2025/08/22`
 */
export function fmtCommentTime(raw: string) {
  const d = new Date(raw)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  if (d.getFullYear() !== new Date().getFullYear()) {
    return `${d.getFullYear()}/${m}/${day}`
  }
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return `${m}/${day} ${hm}`
}

/**
 * 补全网站协议：没有 scheme 时加上 https://。
 * @param raw 用户填写的网站
 * @returns 带协议的地址；空输入仍为空串
 */
export function ensureWebsiteHref(raw: string) {
  const value = raw.trim()
  if (!value) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return value
  return `https://${value}`
}

/**
 * 由网站得到站点图标地址（Google Favicon）。
 * @param website 评论填写的网站，可空
 * @param size CSS 像素边长，请求按 2x
 * @returns 图标 URL；无法解析主机时为 null
 */
export function websiteIconUrl(website: string | null | undefined, size = 32): string | null {
  if (!website?.trim()) return null
  try {
    const href = ensureWebsiteHref(website)
    const host = new URL(href).hostname
    if (!host) return null
    const px = Math.max(16, Math.round(size * 2))
    return `https://www.google.com/s2/favicons?sz=${px}&domain=${encodeURIComponent(host)}`
  } catch {
    return null
  }
}
