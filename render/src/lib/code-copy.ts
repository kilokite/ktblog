const COPY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>'

const CHECK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'

/**
 * 为正文中的代码块注入复制按钮。
 * 每个 pre 外包一层 .code-block 容器（按钮放容器里，避免随代码横向滚动）；
 * 单行代码按钮垂直居中显示在右侧，多行代码显示在右上角。
 * 复制成功后图标变为对号，2 秒后还原。可重复调用，已处理过的块会跳过。
 * @param root 文章正文根元素
 */
export function enhanceCodeBlocks(root: HTMLElement) {
  for (const pre of Array.from(root.querySelectorAll('pre'))) {
    if (pre.parentElement?.classList.contains('code-block')) continue
    const code = pre.querySelector('code')
    const text = (code ?? pre).textContent ?? ''
    if (!text.trim()) continue

    const single = !text.trim().includes('\n')

    const wrap = document.createElement('div')
    wrap.className = single ? 'code-block code-block--single' : 'code-block'
    pre.replaceWith(wrap)
    wrap.appendChild(pre)

    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'code-copy'
    btn.setAttribute('aria-label', '复制代码')
    btn.innerHTML = COPY_SVG

    let timer: number | undefined
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text.replace(/\n$/, ''))
      } catch {
        return
      }
      btn.innerHTML = CHECK_SVG
      btn.classList.add('code-copy--done')
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        btn.innerHTML = COPY_SVG
        btn.classList.remove('code-copy--done')
      }, 2000)
    })

    wrap.appendChild(btn)
  }
}
