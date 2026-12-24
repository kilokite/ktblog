import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkDirective from 'remark-directive'
import remarkRehype from 'remark-rehype'
import rehypeRaw from 'rehype-raw'
import rehypeSlug from 'rehype-slug'
import rehypeHighlight from 'rehype-highlight'
import rehypeStringify from 'rehype-stringify'
import { remarkCustomDirectives } from './directives.js'
import {
  remarkCodeMeta,
  rehypeCodeBlocks,
  rehypeEditorialElements,
} from './plugins.js'

/**
 * 将 Markdown 原文渲染为 HTML（含 GFM、代码高亮、代码块顶栏、社论风组件与自定义指令）。
 * @param md Markdown 字符串
 * @returns HTML 字符串
 */
export async function renderMarkdown(md: string): Promise<string> {
  if (!md) return ''

  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkDirective)
    .use(remarkCodeMeta)
    .use(remarkCustomDirectives)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSlug)
    .use(rehypeHighlight, { detect: true, ignoreMissing: true })
    .use(rehypeCodeBlocks)
    .use(rehypeEditorialElements)
    .use(rehypeStringify)
    .process(md)

  return String(file)
}

export { directiveHandlers } from './directives.js'
export type { DirectiveHandler } from './directives.js'
