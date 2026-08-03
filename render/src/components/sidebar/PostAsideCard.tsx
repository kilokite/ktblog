import { createEffect, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { useApi } from '../../lib/api'
import { getVisitorId } from '../../lib/visitor'
import './PostAsideCard.scss'

interface TocItem {
  id: string
  text: string
  depth: number
}

interface LikeState {
  count: number
  liked: boolean
}

/** 目录高亮与锚点跳转的顶部偏移（固定导航栏 54px + 余量） */
const SCROLL_OFFSET = 70

/**
 * 文章页专属侧边栏卡片：文章目录、阅读百分比与点赞胶囊按钮。
 * 目录从正文 DOM 中提取（h1–h3），阅读进度按正文在视口中的滚动位置计算。
 */
export default function PostAsideCard(props: { postId: string; body?: HTMLElement }) {
  const api = useApi()
  const [toc, setToc] = createSignal<TocItem[]>([])
  const [activeId, setActiveId] = createSignal('')
  const [progress, setProgress] = createSignal(0)
  const [likes, setLikes] = createSignal<LikeState>()
  const [pending, setPending] = createSignal(false)

  /** 依据当前滚动位置刷新阅读百分比和目录高亮 */
  function update() {
    const body = props.body
    if (!body) return

    const rect = body.getBoundingClientRect()
    const top = rect.top + window.scrollY
    const read = window.scrollY + window.innerHeight - top
    setProgress(Math.min(100, Math.max(0, Math.round((read / rect.height) * 100))))

    const line = window.scrollY + SCROLL_OFFSET + 1
    let current = ''
    for (const item of toc()) {
      const el = document.getElementById(item.id)
      if (!el) continue
      if (el.getBoundingClientRect().top + window.scrollY <= line) current = item.id
    }
    setActiveId(current)
  }

  // 正文渲染后提取标题生成目录；无 id 的标题补全 id 以支持锚点跳转
  createEffect(() => {
    const body = props.body
    if (!body) {
      setToc([])
      return
    }
    const headings = Array.from(body.querySelectorAll<HTMLElement>('h1, h2, h3'))
    setToc(
      headings.map((el, i) => {
        if (!el.id) el.id = `toc-${i}`
        return { id: el.id, text: el.textContent ?? '', depth: Number(el.tagName[1]) }
      }),
    )
    update()
  })

  onMount(() => {
    let raf = 0
    const schedule = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        update()
      })
    }
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    onCleanup(() => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (raf) cancelAnimationFrame(raf)
    })

    void (async () => {
      const res = await api.posts[':id'].reactions.$get({
        param: { id: props.postId },
        query: { visitorId: getVisitorId() },
      })
      if (res.ok) setLikes(await res.json())
    })()
  })

  /** 切换点赞状态；先乐观更新，失败时回滚 */
  async function toggleLike() {
    const current = likes()
    if (!current || pending()) return
    setPending(true)
    setLikes({ count: current.count + (current.liked ? -1 : 1), liked: !current.liked })
    try {
      const res = await api.posts[':id'].reactions.$post({
        param: { id: props.postId },
        json: { visitorId: getVisitorId() },
      })
      if (res.ok) setLikes(await res.json())
      else setLikes(current)
    } catch {
      setLikes(current)
    }
    setPending(false)
  }

  function scrollToHeading(id: string) {
    const el = document.getElementById(id)
    if (!el) return
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - SCROLL_OFFSET,
      behavior: 'smooth',
    })
  }

  return (
    <div class="post-aside-card">
      <Show when={toc().length > 0}>
        <nav class="pa-toc" aria-label="文章目录">
          <For each={toc()}>
            {(item) => (
              <a
                class={`pa-toc-item pa-depth-${item.depth}`}
                classList={{ active: activeId() === item.id }}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault()
                  scrollToHeading(item.id)
                }}
              >
                {item.text}
              </a>
            )}
          </For>
        </nav>
      </Show>

      <div class="pa-footer">
        <button
          type="button"
          class="pa-like"
          classList={{ liked: likes()?.liked }}
          disabled={!likes()}
          onClick={toggleLike}
          aria-label={likes()?.liked ? '取消点赞' : '点赞'}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
          <span class="pa-like-count">{likes()?.count ?? 0}</span>
        </button>
        <span class="pa-progress">{progress()}%</span>
      </div>
    </div>
  )
}
