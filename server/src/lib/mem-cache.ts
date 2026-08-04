interface Entry<T> {
  value: T
  /** 过期时间戳（毫秒），缺省为永不过期 */
  expiresAt?: number
}

/** 所有缓存实例的注册表，键为命名空间，用于统一管理 */
const registry = new Map<string, Map<string, Entry<unknown>>>()

export interface MemCacheOptions {
  /** 条目有效期（毫秒），缺省为永不过期 */
  ttlMs?: number
  /** 条目数上限，超出时按 LRU 淘汰最久未使用的条目；缺省为不限制 */
  maxEntries?: number
}

export type MemCache<T> = {
  get(key: string): T | undefined
  set(key: string, value: T): void
  delete(key: string): void
  clear(): void
  /** 命中则直接返回缓存值，否则调用 factory 计算并写入缓存 */
  getOrSet(key: string, factory: () => T): T
}

/**
 * 创建一个进程内 KV 缓存。
 * @param namespace 命名空间，需全局唯一，用于统一管理与统计
 * @param options 可选的过期时间与容量上限
 * @returns 该命名空间下的缓存实例
 */
export function createMemCache<T>(
  namespace: string,
  options: MemCacheOptions = {},
): MemCache<T> {
  if (registry.has(namespace)) throw new Error(`duplicate cache namespace: ${namespace}`)
  const { ttlMs, maxEntries } = options
  const store = new Map<string, Entry<T>>()
  registry.set(namespace, store as Map<string, Entry<unknown>>)

  function get(key: string): T | undefined {
    const entry = store.get(key)
    if (!entry) return undefined
    if (entry.expiresAt !== undefined && entry.expiresAt <= Date.now()) {
      store.delete(key)
      return undefined
    }
    if (maxEntries !== undefined) {
      // 重新插入以维持 Map 的插入序作为 LRU 顺序
      store.delete(key)
      store.set(key, entry)
    }
    return entry.value
  }

  function set(key: string, value: T): void {
    store.delete(key)
    store.set(key, {
      value,
      expiresAt: ttlMs !== undefined ? Date.now() + ttlMs : undefined,
    })
    if (maxEntries !== undefined && store.size > maxEntries) {
      const oldest = store.keys().next().value
      if (oldest !== undefined) store.delete(oldest)
    }
  }

  return {
    get,
    set,
    delete: (key) => void store.delete(key),
    clear: () => store.clear(),
    getOrSet(key, factory) {
      const hit = get(key)
      if (hit !== undefined) return hit
      const value = factory()
      set(key, value)
      return value
    },
  }
}

/**
 * 清空缓存。
 * @param namespace 命名空间；不传时清空所有命名空间
 */
export function clearMemCache(namespace?: string): void {
  if (namespace !== undefined) {
    registry.get(namespace)?.clear()
    return
  }
  for (const store of registry.values()) store.clear()
}

/**
 * 各命名空间的缓存条目数，便于观测。
 * @returns 命名空间到条目数的映射
 */
export function memCacheStats(): Record<string, number> {
  return Object.fromEntries([...registry].map(([ns, store]) => [ns, store.size]))
}
