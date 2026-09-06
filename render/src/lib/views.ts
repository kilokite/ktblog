import { getVisitorId } from './visitor'
import type { ApiClient } from './api'

const recorded = new Set<string>()

/**
 * 向服务端上报一次文章浏览。同一会话内同一篇文章只请求一次。
 * @param api Hono RPC 客户端
 * @param postId 文章 id
 * @returns 最新浏览量；未计数或失败时为 null
 */
export async function recordPostView(api: ApiClient, postId: string): Promise<number | null> {
  if (recorded.has(postId)) return null
  recorded.add(postId)
  try {
    const res = await api.posts[':id'].views.$post({
      param: { id: postId },
      json: { visitorId: getVisitorId() },
    })
    if (!res.ok) {
      recorded.delete(postId)
      return null
    }
    const data = await res.json()
    return data.viewCount
  } catch {
    recorded.delete(postId)
    return null
  }
}
