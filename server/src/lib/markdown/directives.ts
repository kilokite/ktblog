import type { Html, Nodes, Parents, Root } from 'mdast'
import { visit } from 'unist-util-visit'
import { escapeHtml, renderGithubCard } from './github-card.js'

/** 自定义指令处理器：接收属性表，返回 HTML 片段 */
export type DirectiveHandler = (
  attrs: Record<string, string>,
) => Promise<string> | string

/**
 * 已注册的自定义 Markdown 指令。
 * 新增指令时在此登记即可，语法为 `::name{key="value"}`。
 */
export const directiveHandlers: Record<string, DirectiveHandler> = {
  github: (attrs) => renderGithubCard(attrs.repo ?? ''),
}

interface DirectiveLike {
  type: string
  name: string
  attributes?: Record<string, string | null | undefined> | null
}

/**
 * 将 remark-directive 节点替换为 HTML。
 * 已注册指令走对应 handler；未注册指令降级为转义后的原文文本。
 */
export function remarkCustomDirectives() {
  return async (tree: Root) => {
    const targets: { node: DirectiveLike; index: number; parent: Parents }[] = []

    visit(tree, (node: Nodes, index, parent) => {
      if (
        (node.type === 'leafDirective' ||
          node.type === 'containerDirective' ||
          node.type === 'textDirective') &&
        parent &&
        typeof index === 'number'
      ) {
        targets.push({
          node: node as unknown as DirectiveLike,
          index,
          parent,
        })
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
