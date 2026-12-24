import { createHash } from 'node:crypto'
import { createMemCache } from '../mem-cache.js'
import { renderMarkdown } from './index.js'

/**
 * 渲染结果缓存，key 为 Markdown 原文的 sha256，内容变更后自然失效。
 * TTL 过期后重新渲染以刷新 GitHub 卡片等动态内容。
 */
const cache = createMemCache<string>('markdown-html', {
  ttlMs: Number(process.env.MARKDOWN_CACHE_TTL_MS ?? 10 * 60 * 1000),
  maxEntries: 500,
})

const PIPELINE_VERSION = 'v2'

/**
 * 带缓存的 Markdown 渲染。
 * 命中且未过期时直接返回缓存的 HTML，否则重新渲染并写入缓存。
 * @param md Markdown 字符串
 * @returns HTML 字符串
 */
export async function renderMarkdownCached(md: string): Promise<string> {
  if (!md) return ''

  const key = createHash('sha256').update(`${PIPELINE_VERSION}\0${md}`).digest('hex')
  const hit = cache.get(key)
  if (hit !== undefined) return hit

  const html = await renderMarkdown(md)
  cache.set(key, html)
  return html
}
