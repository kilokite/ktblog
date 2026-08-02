/** 所有缓存实例的注册表，键为命名空间，用于统一管理 */
const registry = new Map<string, Map<string, unknown>>()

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
 * @returns 该命名空间下的缓存实例
 */
export function createMemCache<T>(namespace: string): MemCache<T> {
  if (registry.has(namespace)) throw new Error(`duplicate cache namespace: ${namespace}`)
  const store = new Map<string, T>()
  registry.set(namespace, store)
  return {
    get: (key) => store.get(key),
    set: (key, value) => void store.set(key, value),
    delete: (key) => void store.delete(key),
    clear: () => store.clear(),
    getOrSet(key, factory) {
      if (store.has(key)) return store.get(key)!
      const value = factory()
      store.set(key, value)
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
