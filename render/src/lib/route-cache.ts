import { isServer } from 'solid-js/web'
import type { ApiClient } from './api'

interface CacheEntry<T> {
  data: T
  updatedAt: number
}

const DEFAULT_TTL_MS = 30_000
const cache = new Map<string, CacheEntry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()

/**
 * 写入客户端路由缓存（仅客户端生效，SSR 阶段跳过以避免跨请求污染）。
 * @param key 缓存键
 * @param data 接口返回数据
 */
export function writeRouteCache<T>(key: string, data: T | null | undefined) {
  if (isServer || data == null) return
  cache.set(key, { data, updatedAt: Date.now() })
}

/**
 * 读取客户端路由缓存。命中时返回数据与是否仍在新鲜期内；服务端恒返回 undefined。
 * @param key 缓存键
 * @param ttlMs 缓存新鲜期（毫秒）
 */
export function readRouteCache<T>(
  key: string,
  ttlMs = DEFAULT_TTL_MS,
): { data: T; fresh: boolean } | undefined {
  if (isServer) return undefined
  const entry = cache.get(key)
  if (!entry) return undefined
  return {
    data: entry.data as T,
    fresh: Date.now() - entry.updatedAt < ttlMs,
  }
}

function runDeduped<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key) as Promise<T> | undefined
  if (existing) return existing
  const promise = loader()
    .then((data) => {
      writeRouteCache(key, data)
      return data
    })
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key)
    })
  inflight.set(key, promise)
  return promise
}

/**
 * 供 `createResource` 使用的客户端 stale-while-revalidate 获取器。
 * - SSR 阶段直接调用 loader，不读写缓存；
 * - 客户端命中缓存时同步返回数据（不挂起局部 Suspense、零骨架屏闪烁），过期则在后台静默刷新；
 * - 未命中时自动复用悬停预加载的在途请求，避免重复发包。
 * @param key 缓存键
 * @param loader 实际请求函数
 * @param onRevalidate 后台刷新拿到新数据后的回调（通常传入 resource 的 mutate）
 */
export function fetchWithRouteCache<T>(
  key: string,
  loader: () => Promise<T>,
  onRevalidate?: (fresh: T) => void,
): T | Promise<T> {
  if (isServer) return loader()

  const cached = readRouteCache<T>(key)
  if (cached) {
    if (!cached.fresh) {
      void runDeduped(key, loader).then((fresh) => {
        if (fresh != null) onRevalidate?.(fresh)
      })
    }
    return cached.data
  }

  return runDeduped(key, loader)
}

/**
 * 供 `@solidjs/router` 的 `preload` 在悬停链接时触发后台预加载（仅客户端生效）。
 * @param key 缓存键
 * @param loader 实际请求函数
 */
export function preloadRouteCache<T>(key: string, loader: () => Promise<T>) {
  if (isServer) return
  const cached = readRouteCache<T>(key)
  if (cached?.fresh || inflight.has(key)) return
  void runDeduped(key, loader).catch(() => {})
}

export function postListKey(page: number) {
  return `posts:list:${page}`
}

export async function loadPostList(api: ApiClient, page: number) {
  const res = await api.posts.$get({ query: { page: String(page) } })
  if (!res.ok) return null
  return res.json()
}

export function postDetailKey(slug: string) {
  return `post:${slug}`
}

export async function loadPostDetail(api: ApiClient, slug: string) {
  const res = await api.posts[':slug'].$get({ param: { slug } })
  if (!res.ok) return null
  return res.json()
}

export const ARCHIVE_CACHE_KEY = 'posts:archive'

export async function loadArchive(api: ApiClient) {
  const res = await api.posts.$get({ query: { size: '9999' } })
  if (!res.ok) return null
  return res.json()
}

export type FilterKind = 'tag' | 'category' | 'series'

export function filteredPostsKey(kind: FilterKind, slug: string, page: number) {
  return `filtered:${kind}:${slug}:${page}`
}

export async function loadFilteredPosts(
  api: ApiClient,
  kind: FilterKind,
  slug: string,
  page: number,
) {
  const listRes = kind === 'tag'
    ? await api.tags.$get()
    : kind === 'series'
      ? await api.series.$get()
      : await api.categories.$get()
  if (!listRes.ok) return null
  const rawEntry = (await listRes.json()).find((entry) => entry.slug === slug)
  if (!rawEntry) return null
  const entry = {
    ...rawEntry,
    name: 'title' in rawEntry ? rawEntry.title : rawEntry.name,
  }

  const res = await api.posts.$get({
    query: {
      page: String(page),
      ...(kind === 'tag'
        ? { tagId: entry.id }
        : kind === 'series'
          ? { seriesId: entry.id }
          : { categoryId: entry.id }),
    },
  })
  if (!res.ok) return null
  return { entry, ...(await res.json()) }
}

export const FRIEND_LINKS_CACHE_KEY = 'friend-links'

export async function loadFriendLinks(api: ApiClient) {
  const res = await api['friend-links'].$get()
  if (!res.ok) return []
  return res.json()
}
