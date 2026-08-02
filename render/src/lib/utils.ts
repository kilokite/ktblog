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

export function fmtDate(raw: string) {
  const d = new Date(raw)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y} / ${m} / ${day}`
}
