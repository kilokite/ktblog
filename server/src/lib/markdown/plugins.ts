import type { Code, Root as MdastRoot } from 'mdast'
import type { Element, ElementContent, Properties, Root as HastRoot } from 'hast'
import { visit } from 'unist-util-visit'

/**
 * 从代码块的 meta 字符串中解析标题（支持 `title="..."`、`title='...'` 或直接跟在语言后的文件名）。
 * @param meta fenced code block 的 meta 文本
 * @returns 提取出的标题；未声明时返回 null
 */
function parseCodeTitle(meta: string | null | undefined): string | null {
  if (!meta) return null
  const trimmed = meta.trim()
  if (!trimmed) return null

  const quoted = trimmed.match(/(?:^|\s)title=(?:"([^"]+)"|'([^']+)'|(\S+))/)
  if (quoted) {
    return quoted[1] ?? quoted[2] ?? quoted[3] ?? null
  }
  return trimmed
}

/**
 * remark 插件：把 fenced code block 的标题信息挂载到 `data-title`，供后续 rehype 包装器渲染顶栏。
 */
export function remarkCodeMeta() {
  return (tree: MdastRoot) => {
    visit(tree, 'code', (node: Code) => {
      const title = parseCodeTitle(node.meta)
      if (!title) return
      node.data ??= {}
      const hProps: Properties = { ...(node.data.hProperties ?? {}), 'data-title': title }
      node.data.hProperties = hProps
    })
  }
}

/**
 * 读取 HAST 节点上的 class 列表并统一返回字符串数组。
 * @param node HAST 元素节点
 * @returns class 名称数组
 */
function getClassList(node: Element): string[] {
  const raw: unknown = node.properties?.className
  if (Array.isArray(raw)) return raw.map(String)
  if (typeof raw === 'string') return raw.split(/\s+/).filter(Boolean)
  return []
}

/**
 * 从 `code` 元素的 class 列表中解析语言名称（如 `language-ts` -> `ts`）。
 * @param codeEl 代码元素节点
 * @returns 语言标签；未声明时返回空字符串
 */
function extractCodeLanguage(codeEl: Element): string {
  for (const cls of getClassList(codeEl)) {
    if (cls.startsWith('language-')) return cls.slice('language-'.length)
  }
  return ''
}

/**
 * 构建使用 `currentColor` 的内联复制图标 SVG 节点。
 * @returns HAST SVG 元素
 */
function createCopyIconSvg(): Element {
  return {
    type: 'element',
    tagName: 'svg',
    properties: {
      width: 12,
      height: 12,
      viewBox: '0 0 12 12',
      fill: 'none',
      ariaHidden: 'true',
    },
    children: [
      {
        type: 'element',
        tagName: 'path',
        properties: {
          d: 'M5 4H10C10.5523 4 11 4.44772 11 5V10C11 10.5523 10.5523 11 10 11H5C4.44772 11 4 10.5523 4 10V5C4 4.44772 4.44772 4 5 4Z',
          stroke: 'currentColor',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        },
        children: [],
      },
      {
        type: 'element',
        tagName: 'path',
        properties: {
          d: 'M2 8C1.45 8 1 7.55 1 7V2C1 1.45 1.45 1 2 1H7C7.55 1 8 1.45 8 2',
          stroke: 'currentColor',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        },
        children: [],
      },
    ],
  }
}

/**
 * 构建使用 `currentColor` 的内联对勾图标 SVG 节点。
 * @returns HAST SVG 元素
 */
function createCheckIconSvg(): Element {
  return {
    type: 'element',
    tagName: 'svg',
    properties: {
      width: 12,
      height: 12,
      viewBox: '0 0 12 12',
      fill: 'none',
      ariaHidden: 'true',
    },
    children: [
      {
        type: 'element',
        tagName: 'path',
        properties: {
          d: 'M10 3L4.5 8.5L2 6',
          stroke: 'currentColor',
          strokeWidth: '1.5',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        },
        children: [],
      },
    ],
  }
}

/**
 * rehype 插件：在语法高亮完成后，将 `<pre><code>` 包装为带文件名/语言顶栏与复制按钮的代码块容器。
 */
export function rehypeCodeBlocks() {
  return (tree: HastRoot) => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName !== 'pre' || !parent || typeof index !== 'number') return
      if (parent.type === 'element' && getClassList(parent).includes('md-code-block')) return

      const codeEl = node.children.find(
        (child): child is Element => child.type === 'element' && child.tagName === 'code',
      )
      if (!codeEl) return

      const rawTitle = codeEl.properties?.['data-title'] ?? codeEl.properties?.dataTitle
      const title =
        (typeof rawTitle === 'string' && rawTitle.trim()) || extractCodeLanguage(codeEl) || 'code'

      if (codeEl.properties) {
        delete codeEl.properties['data-title']
        delete codeEl.properties.dataTitle
      }

      const wrapper: Element = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['md-code-block'] },
        children: [
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['md-code-header'] },
            children: [
              {
                type: 'element',
                tagName: 'span',
                properties: { className: ['md-code-title'] },
                children: [{ type: 'text', value: title }],
              },
              {
                type: 'element',
                tagName: 'button',
                properties: {
                  type: 'button',
                  className: ['md-code-copy'],
                  'data-copy-code': 'true',
                },
                children: [
                  createCopyIconSvg(),
                  {
                    type: 'element',
                    tagName: 'span',
                    properties: { className: ['md-code-copy-label'] },
                    children: [{ type: 'text', value: '复制' }],
                  },
                ],
              },
            ],
          },
          node,
        ],
      }

      parent.children[index] = wrapper
    })
  }
}

/**
 * 将 `li.task-list-item` 中的原生 checkbox 替换为 iOS Reminders 风格圆形状态标。
 * @param li 任务列表项节点
 */
function transformTaskListItem(li: Element) {
  let inputIdx = -1
  let container: Element = li

  const directIdx = li.children.findIndex(
    (c) => c.type === 'element' && c.tagName === 'input' && c.properties?.type === 'checkbox',
  )
  if (directIdx !== -1) {
    inputIdx = directIdx
  } else {
    const firstP = li.children.find((c): c is Element => c.type === 'element' && c.tagName === 'p')
    if (firstP) {
      const pIdx = firstP.children.findIndex(
        (c) => c.type === 'element' && c.tagName === 'input' && c.properties?.type === 'checkbox',
      )
      if (pIdx !== -1) {
        container = firstP
        inputIdx = pIdx
      }
    }
  }

  if (inputIdx === -1) return

  const checkbox = container.children[inputIdx] as Element
  const checked = Boolean(checkbox.properties?.checked)

  const checkBadge: Element = {
    type: 'element',
    tagName: 'span',
    properties: {
      className: checked ? ['md-task-check', 'md-task-check--checked'] : ['md-task-check'],
      role: 'checkbox',
      'aria-checked': checked ? 'true' : 'false',
    },
    children: checked ? [createCheckIconSvg()] : [],
  }

  const remaining = container.children.slice(inputIdx + 1)
  if (remaining[0]?.type === 'text') {
    remaining[0] = { type: 'text', value: remaining[0].value.replace(/^\s+/, '') }
  }

  const inlineParts: ElementContent[] = []
  const blockParts: ElementContent[] = []
  for (const child of remaining) {
    if (child.type === 'element' && (child.tagName === 'ul' || child.tagName === 'ol')) {
      blockParts.push(child)
    } else {
      inlineParts.push(child)
    }
  }

  const textSpan: Element = {
    type: 'element',
    tagName: 'span',
    properties: { className: ['md-task-text'] },
    children: inlineParts,
  }

  if (checked) {
    const classes = getClassList(li)
    if (!classes.includes('task-list-item--checked')) {
      li.properties = { ...li.properties, className: [...classes, 'task-list-item--checked'] }
    }
  }

  if (container === li) {
    li.children = [
      {
        type: 'element',
        tagName: 'div',
        properties: { className: ['md-task-row'] },
        children: [checkBadge, textSpan],
      },
      ...blockParts,
    ]
  } else {
    container.tagName = 'div'
    container.properties = { className: ['md-task-row'] }
    container.children = [checkBadge, textSpan]
  }
}

/**
 * 处理引文块中的注脚说明（支持 `:::quote{caption="..."}` 或末段以 `— ` / `-- ` 开头的标准 Markdown 引文）。
 * @param blockquote 引文元素节点
 */
function transformBlockquote(blockquote: Element) {
  const captionAttr = blockquote.properties?.['data-caption'] ?? blockquote.properties?.dataCaption
  if (typeof captionAttr === 'string' && captionAttr.trim()) {
    delete blockquote.properties?.['data-caption']
    delete blockquote.properties?.dataCaption
    blockquote.children.push({
      type: 'element',
      tagName: 'footer',
      properties: { className: ['md-quote-caption'] },
      children: [{ type: 'text', value: captionAttr.trim() }],
    })
    return
  }

  const elementChildren = blockquote.children.filter((c): c is Element => c.type === 'element')
  if (elementChildren.length < 2) return

  const last = elementChildren[elementChildren.length - 1]
  if (last.tagName !== 'p') return
  const firstChild = last.children[0]
  if (firstChild?.type !== 'text') return

  const match = firstChild.value.match(/^(?:—|--)\s+/)
  if (!match) return

  firstChild.value = firstChild.value.slice(match[0].length)
  last.tagName = 'footer'
  last.properties = { ...last.properties, className: ['md-quote-caption'] }
}

/**
 * rehype 插件：统一处理任务清单样式、表格滚动容器、Callout 标题、引文注脚与外链新标签属性。
 */
export function rehypeEditorialElements() {
  return (tree: HastRoot) => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName === 'aside' && getClassList(node).includes('md-callout')) {
        const title = node.properties?.['data-title'] ?? node.properties?.dataTitle
        if (typeof title === 'string' && title.trim()) {
          delete node.properties?.['data-title']
          delete node.properties?.dataTitle
          node.children.unshift({
            type: 'element',
            tagName: 'div',
            properties: { className: ['md-callout-title'] },
            children: [{ type: 'text', value: title.trim() }],
          })
        }
        return
      }

      if (node.tagName === 'li' && getClassList(node).includes('task-list-item')) {
        transformTaskListItem(node)
        return
      }

      if (node.tagName === 'blockquote') {
        transformBlockquote(node)
        return
      }

      if (node.tagName === 'table' && parent && typeof index === 'number') {
        const parentClasses = parent.type === 'element' ? getClassList(parent) : []
        if (!parentClasses.includes('md-table-wrap')) {
          parent.children[index] = {
            type: 'element',
            tagName: 'div',
            properties: { className: ['md-table-wrap'] },
            children: [node],
          }
        }
        return
      }

      if (node.tagName === 'a') {
        const href = node.properties?.href
        if (typeof href === 'string' && /^https?:\/\//i.test(href)) {
          node.properties = {
            ...node.properties,
            target: '_blank',
            rel: ['noopener', 'noreferrer'],
          }
        }
      }
    })
  }
}
