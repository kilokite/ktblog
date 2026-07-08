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

export function fmtDate(raw: string) {
  const d = new Date(raw)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y} / ${m} / ${day}`
}
