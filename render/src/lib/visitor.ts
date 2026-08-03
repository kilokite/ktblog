const STORAGE_KEY = 'ktblog-visitor-id'

/**
 * 获取当前浏览器的匿名访客标识（UUID）。
 * 首次调用时生成并持久化到 localStorage，之后保持不变；仅可在客户端调用。
 * @returns 访客 UUID 字符串
 */
export function getVisitorId(): string {
  let id = localStorage.getItem(STORAGE_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(STORAGE_KEY, id)
  }
  return id
}
