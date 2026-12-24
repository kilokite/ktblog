import type { Html, Nodes, Parents, Root } from 'mdast'
import type { Properties } from 'hast'
import { visit } from 'unist-util-visit'
import { escapeHtml, renderGithubCard } from './github-card.js'

/** 自定义指令处理器：接收属性表，返回 HTML 片段 */
export type DirectiveHandler = (
  attrs: Record<string, string>,
) => Promise<string> | string

const CALLOUT_TYPES = new Set(['info', 'tip', 'warning', 'danger'])

/**
 * 已注册的自定义 Markdown 指令。
 * 新增指令时在此登记即可，语法为 `::name{key="value"}`。
 */
export const directiveHandlers: Record<string, DirectiveHandler> = {
  github: (attrs) =>
    renderGithubCard({
      repo: attrs.repo ?? '',
      description: attrs.description,
      language: attrs.language,
      stars: attrs.stars,
      forks: attrs.forks,
      avatar: attrs.avatar,
    }),
}

interface DirectiveLike {
  type: 'containerDirective' | 'leafDirective' | 'textDirective'
  name: string
  attributes?: Record<string, string | null | undefined> | null
  data?: {
    hName?: string
    hProperties?: Properties
  }
}

/**
 * 将 remark-directive 节点转换为对应结构：
 * - `:::callout` / `:::quote` 容器指令保留内部 Markdown 子节点并映射为语义容器；
 * - 已登记在 `directiveHandlers` 中的指令交由对应 handler 生成 HTML；
 * - 未注册指令降级为转义后的原文文本。
 */
export function remarkCustomDirectives() {
  return async (tree: Root) => {
    const targets: { node: DirectiveLike; index: number; parent: Parents }[] = []

    visit(tree, (raw: Nodes, index, parent) => {
      if (
        (raw.type === 'leafDirective' ||
          raw.type === 'containerDirective' ||
          raw.type === 'textDirective') &&
        parent &&
        typeof index === 'number'
      ) {
        const node = raw as unknown as DirectiveLike
        const attrs = node.attributes ?? {}

        if (node.type === 'containerDirective' && node.name === 'callout') {
          const variant = attrs.type && CALLOUT_TYPES.has(attrs.type) ? attrs.type : 'info'
          node.data ??= {}
          node.data.hName = 'aside'
          node.data.hProperties = {
            className: ['md-callout', `md-callout--${variant}`],
            ...(attrs.title ? { 'data-title': attrs.title } : {}),
          }
          return
        }

        if (node.type === 'containerDirective' && node.name === 'quote') {
          node.data ??= {}
          node.data.hName = 'blockquote'
          node.data.hProperties = {
            ...(attrs.caption ? { 'data-caption': attrs.caption } : {}),
          }
          return
        }

        targets.push({ node, index, parent })
      }
    })

    await Promise.all(
      targets.map(async ({ node, index, parent }) => {
        const raw = node.attributes ?? {}
        const attrs: Record<string, string> = {}
        for (const [key, value] of Object.entries(raw)) {
          if (value != null) attrs[key] = String(value)
        }

        const handler = directiveHandlers[node.name]
        const html = handler
          ? await handler(attrs)
          : `<span class="md-directive-unknown">${escapeHtml(`::${node.name}`)}</span>`

        const replacement: Html = { type: 'html', value: html }
        parent.children[index] = replacement
      }),
    )
  }
}
