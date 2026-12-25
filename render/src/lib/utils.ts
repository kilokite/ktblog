const SITE_TZ_OFFSET_MS = 8 * 60 * 60 * 1000

/**
 * 将时间戳或 ISO 日期字符串拆解为东八区（UTC+8）的年月日时分，
 * 避免 SSR 与客户端因运行环境时区不同产生水合文本或分组差异。
 * @param raw ISO 日期字符串、毫秒时间戳或 Date 对象
 * @returns 东八区年月日时分数值对象
 */
export function getSiteDateParts(raw: string | number | Date) {
  const ts =
    raw instanceof Date ? raw.getTime() : typeof raw === 'number' ? raw : Date.parse(raw)
  const d = new Date(ts + SITE_TZ_OFFSET_MS)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hours: d.getUTCHours(),
    minutes: d.getUTCMinutes(),
  }
}

/**
 * 将符号字段解析为图标地址。
 * @param symbol 符号值，图标固定链接（/icon-packs/ 开头）或普通文字
 * @returns 图标 URL；非图标链接时返回 null
 */
export function symbolIconUrl(symbol: string) {
  if (!symbol.startsWith('/icon-packs/')) return null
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
  return String(Math.trunc(count)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function fmtDate(raw: string) {
  const { year, month, day } = getSiteDateParts(raw)
  return `${year} / ${String(month).padStart(2, '0')} / ${String(day).padStart(2, '0')}`
}

/**
 * 将日期字符串格式化为中文社论风日期（如 `2026 年 9 月 6 日`）。
 * @param raw ISO 日期字符串
 * @returns 中文年月日文本
 */
export function fmtDateCN(raw: string) {
  const { year, month, day } = getSiteDateParts(raw)
  return `${year} 年 ${month} 月 ${day} 日`
}

/**
 * 评论时间：同年显示月日与时刻，跨年补上年份。
 * @param raw ISO 时间
 * @returns 如 `08/22 21:04` 或 `2025/08/22`
 */
export function fmtCommentTime(raw: string) {
  const { year, month, day, hours, minutes } = getSiteDateParts(raw)
  const m = String(month).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  if (year !== getSiteDateParts(Date.now()).year) {
    return `${year}/${m}/${d}`
  }
  const hm = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
  return `${m}/${d} ${hm}`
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
