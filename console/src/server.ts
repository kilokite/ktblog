import { hc } from 'hono/client'
import type { ApiType } from '@server/routes'
import { useMainStore } from './store/mainStore'

/** server 的源地址（不含 /api），用于拼接静态资源 URL（如图标包文件） */
export const serverOrigin = import.meta.env.DEV
  ? 'http://localhost:3000'
  : window.location.origin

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
