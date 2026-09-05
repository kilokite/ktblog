/**
 * 由邮箱 SHA-256 得到 Gravatar 地址；无头像时接口返回 404。
 * @param hash 小写邮箱的 SHA-256 hex；无邮箱时为 null
 * @param size CSS 像素边长，请求按 2x
 * @returns Gravatar URL；无 hash 时返回 null
 */
export function gravatarUrl(hash: string | null | undefined, size = 32): string | null {
  if (!hash) return null
  const px = Math.max(16, Math.round(size * 2))
  return `https://www.gravatar.com/avatar/${hash}?s=${px}&d=404`
}

/**
 * 计算邮箱的 SHA-256，供本地预览头像。
 * @param email 用户输入的邮箱
 * @returns 小写 trim 后的 SHA-256 hex；空输入时为 null
 */
export async function hashEmailForGravatar(email: string): Promise<string | null> {
  const normalized = email.trim().toLowerCase()
  if (!normalized) return null
  const data = new TextEncoder().encode(normalized)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
