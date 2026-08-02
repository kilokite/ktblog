import { hc } from 'hono/client'
import type { ApiType } from '@server/routes'
import { useMainStore } from './store/mainStore'

/** server 的源地址（不含 /api），用于拼接静态资源 URL（如图标包文件） */
export const serverOrigin = import.meta.env.DEV
  ? 'http://localhost:3000'
  : window.location.origin

/**
 * 将存储的资源地址解析为可在 console 中直接展示的完整 URL。
 * 站内相对路径（如 /icon-packs/…）补上 server 源地址，完整 URL 原样返回。
 * @param value 相对路径或完整 URL
 * @returns 可用于 img src 的地址；空值或无法识别的格式返回 null
 */
export function resolveAssetUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('/')) return `${serverOrigin}${trimmed}`
  if (/^https?:\/\//.test(trimmed)) return trimmed
  return null
}

const baseUrl = `${serverOrigin}/api`

export const api = hc<ApiType>(baseUrl, {
  fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
    const store = useMainStore()
    const headers = new Headers(init?.headers)
    if (store.token) headers.set('Authorization', `Bearer ${store.token}`)
    const res = await fetch(input, { ...init, headers })
    if (res.status === 401) store.setToken(null)
    return res
  }
})
