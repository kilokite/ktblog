import { createEffect, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { Heart } from 'lucide-solid'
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
  const [tocEl, setTocEl] = createSignal<HTMLElement>()

  /** 依据当前滚动位置刷新阅读百分比和目录高亮 */
  function update() {
    const body = props.body
    if (!body) return

    const rect = body.getBoundingClientRect()
    const top = rect.top + window.scrollY
    const read = window.scrollY + window.innerHeight - top
    setProgress(rect.height > 0 ? Math.min(100, Math.max(0, Math.round((read / rect.height) * 100))) : 0)

    const line = window.scrollY + SCROLL_OFFSET + 1
    let current = ''
    for (const item of toc()) {
      const el = document.getElementById(item.id)
      if (!el) continue
      if (el.getBoundingClientRect().top + window.scrollY <= line) current = item.id
    }
    setActiveId(current)
  }

  // 目录超高时列表随阅读进度滚动，保持当前项居中（隐藏滚动条，同时允许手动滚轮浏览）
  createEffect(() => {
    const id = activeId()
    const nav = tocEl()
    if (!id || !nav || nav.scrollHeight <= nav.clientHeight) return
    const link = nav.querySelector<HTMLElement>(`a[href="#${CSS.escape(id)}"]`)
    if (!link) return
    // 用矩形坐标计算条目在列表内的位置；offsetTop 会受 sticky 祖先影响不可靠
    const linkTop =
      link.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop
    nav.scrollTo({
      top: linkTop - nav.clientHeight / 2 + link.offsetHeight / 2,
      behavior: 'smooth',
    })
  })

  // 随 postId 切换重新拉取点赞状态，避免系列导航切文时残留上一篇的计数
  createEffect(() => {
    const postId = props.postId
    let cancelled = false
    setLikes(undefined)
    setPending(false)
    void (async () => {
      try {
        const res = await api.posts[':id'].reactions.$get({
          param: { id: postId },
          query: { visitorId: getVisitorId() },
        })
        if (!cancelled && res.ok) setLikes(await res.json())
      } catch {
        // 网络异常时保持未加载态，按钮保持禁用
      }
    })()
    onCleanup(() => {
      cancelled = true
    })
  })

  // 正文渲染后提取标题生成目录；无 id 的标题补全 id 以支持锚点跳转。
  // depth 是相对层级：按文中实际出现的标题级别排名（如只有 h2/h3 则 h2 为 1 级）
  createEffect(() => {
    props.postId
    const body = props.body
    if (!body) {
      setToc([])
      return
    }
    const headings = Array.from(body.querySelectorAll<HTMLElement>('h1, h2, h3'))
    const levels = [...new Set(headings.map((el) => Number(el.tagName[1])))].sort()
    setToc(
      headings.map((el, i) => {
        if (!el.id) el.id = `toc-${i}`
        return {
          id: el.id,
          text: el.textContent ?? '',
          depth: levels.indexOf(Number(el.tagName[1])) + 1,
        }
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
        <nav class="pa-toc no-overlay-scrollbar" aria-label="文章目录" ref={setTocEl}>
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
          <Heart size={18} aria-hidden="true" />
          <span class="pa-like-count">{likes()?.count ?? 0}</span>
        </button>
        <span class="pa-progress">{progress()}%</span>
      </div>
    </div>
  )
}
