import { createHash } from 'node:crypto'

/**
 * 由评论邮箱生成 Gravatar 使用的 SHA-256。
 * @param email 可空邮箱
 * @returns 小写 trim 后的 SHA-256 hex；无有效邮箱时为 null
 */
export function gravatarHash(email: string | null | undefined): string | null {
  const normalized = email?.trim().toLowerCase()
  if (!normalized) return null
  return createHash('sha256').update(normalized).digest('hex')
}
