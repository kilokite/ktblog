import { createEffect, createResource, createSignal, For, onCleanup, Show, Suspense } from 'solid-js'
import { Portal } from 'solid-js/web'
import { A, useParams } from '@solidjs/router'
import { BookMarked, ChevronLeft, ChevronRight } from 'lucide-solid'
import { useApi } from '../lib/api'
import { useSiteConfig } from '../lib/site-config'
import { fmtCount, fmtDateCN } from '../lib/utils'
import { recordPostView } from '../lib/views'
import Loading from '../components/Loading'
import Sidebar from '../components/sidebar/Sidebar'
import PostAsideCard from '../components/sidebar/PostAsideCard'
import CommentSection from '../components/CommentSection'
import './PostDetail.scss'

/**
 * 复制按钮反馈定时器映射，避免连续点击同一按钮时状态提前重置。
 */
const copyTimers = new WeakMap<HTMLButtonElement, number>()

export default function PostDetail() {
  const params = useParams<{ slug: string }>()
  const api = useApi()
  const siteConfig = useSiteConfig()
  const [bodyEl, setBodyEl] = createSignal<HTMLElement>()
  const [lightbox, setLightbox] = createSignal<{ src: string; alt: string } | null>(null)

  const [post] = createResource(
    () => params.slug,
    async (slug) => {
      const res = await api.posts[':slug'].$get({ param: { slug } })
      if (!res.ok) return null
      return res.json()
    },
  )
  const [viewCount, setViewCount] = createSignal<number>()

  // 文章就绪后上报浏览；服务端按 visitorId 24h 去重，本会话内同一篇只请求一次
  createEffect(() => {
    const data = post()
    if (!data) {
      setViewCount(undefined)
      return
    }
    setViewCount(data.viewCount)
    void recordPostView(api, data.id).then((count) => {
      if (count != null) setViewCount(count)
    })
  })

  // 灯箱开启时监听 Escape 键关闭
  createEffect(() => {
    if (!lightbox()) return
    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null)
    }
    window.addEventListener('keydown', onKeydown)
    onCleanup(() => window.removeEventListener('keydown', onKeydown))
  })

  /**
   * 代理文章正文内的点击交互：处理代码块一键复制与正文图片点击灯箱放大。
   * @param e 正文容器的鼠标点击事件
   */
  async function handleBodyClick(e: MouseEvent) {
    const target = e.target as HTMLElement | null
    if (!target) return

    const copyBtn = target.closest<HTMLButtonElement>('[data-copy-code]')
    if (copyBtn) {
      const codeEl = copyBtn.closest('.md-code-block')?.querySelector('pre code')
      const text = (codeEl?.textContent ?? '').replace(/\n$/, '')
      if (!text) return

      try {
        await navigator.clipboard.writeText(text)
      } catch {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }

      const label = copyBtn.querySelector<HTMLElement>('.md-code-copy-label')
      if (label) label.textContent = '已复制'
      copyBtn.classList.add('md-code-copy--copied')

      const prev = copyTimers.get(copyBtn)
      if (prev) window.clearTimeout(prev)
      copyTimers.set(
        copyBtn,
        window.setTimeout(() => {
          if (label) label.textContent = '复制'
          copyBtn.classList.remove('md-code-copy--copied')
          copyTimers.delete(copyBtn)
        }, 1800),
      )
      return
    }

    const img = target.closest<HTMLImageElement>('img')
    if (img && !img.closest('.md-code-copy, .md-github-card, .md-task-check')) {
      const src = img.currentSrc || img.src
      if (src) setLightbox({ src, alt: img.alt || '' })
    }
  }

  return (
    <section class="detail-grid">
      <main class="detail-article">
        <Suspense fallback={<Loading variant="detail" />}>
          <Show
            when={post()}
            fallback={
              <article class="article-card">
                <p class="article-empty">{siteConfig().renderUi.messages.postNotFound}</p>
              </article>
            }
          >
            {(p) => {
              const data = p()
              const dateStr = fmtDateCN(data.publishedAt ?? data.createdAt)
              return (
                <>
                  <article class="article-card">
                    <header class="article-header">
                      <div class="article-meta">
                        <div class="article-meta-left">
                          <Show when={data.category}>
                            {(cat) => (
                              <A href={`/category/${cat().slug}`} class="article-category">
                                {cat().name}
                              </A>
                            )}
                          </Show>
                          <Show when={data.tags?.length}>
                            <For each={data.tags}>
                              {(t) => (
                                <A href={`/tag/${t.tag.slug}`} class="article-tag">
                                  #{t.tag.name}
                                </A>
                              )}
                            </For>
                          </Show>
                        </div>
                        <div class="article-meta-right">
                          <span class="article-date">{dateStr}</span>
                          <span class="article-views">
                            {fmtCount(viewCount() ?? data.viewCount)} 阅读
                          </span>
                        </div>
                      </div>
                      <h1 class="article-title">{data.title}</h1>
                    </header>

                    <Show when={data.coverUrl}>
                      {(url) => (
                        <figure class="article-cover">
                          <img src={url()} alt={data.title} />
                        </figure>
                      )}
                    </Show>
                    <div
                      class="article-body"
                      classList={{ 'article-body--no-cover': !data.coverUrl }}
                      onClick={handleBodyClick}
                      innerHTML={data.content}
                      ref={setBodyEl}
                    />
                  </article>
                  <Show when={data.series}>
                    {(series) => (
                      <nav class="series-nav" aria-label={`系列：${series().title}`}>
                        <header class="series-heading">
                          <div class="series-title">
                            <BookMarked size={24} aria-hidden="true" />
                            <h2>
                              <A href={`/series/${series().slug}`} class="series-name">
                                {series().title}
                              </A>
                            </h2>
                          </div>
                          <span class="series-progress">
                            {series().index} / {series().total}
                          </span>
                        </header>
                        <Show when={series().description}>
                          {(description) => <p class="series-description">{description()}</p>}
                        </Show>
                        <div class="series-links">
                          <Show when={series().previous} fallback={<span />}>
                            {(previous) => (
                              <A href={`/post/${previous().slug}`} class="series-link series-link--previous">
                                <small><ChevronLeft size={13} aria-hidden="true" />上一篇</small>
                                <span>{previous().title}</span>
                              </A>
                            )}
                          </Show>
                          <Show when={series().next}>
                            {(next) => (
                              <A href={`/post/${next().slug}`} class="series-link series-link--next">
                                <small>下一篇<ChevronRight size={13} aria-hidden="true" /></small>
                                <span>{next().title}</span>
                              </A>
                            )}
                          </Show>
                        </div>
                      </nav>
                    )}
                  </Show>
                  <CommentSection postId={data.id} />
                </>
              )
            }}
          </Show>
        </Suspense>
      </main>

      <Sidebar
        toc={
          /* 读取 post() 需要自带 Suspense 边界，否则会挂起 App 顶层包裹
             页面过渡的 Suspense，导致路由切换时 Transition 被打断无法跳转 */
          <Suspense>
            <Show when={post()}>
              {(p) => <PostAsideCard postId={p().id} body={bodyEl()} />}
            </Show>
          </Suspense>
        }
      />

      <Show when={lightbox()}>
        {(item) => (
          <Portal>
            <div
              class="md-lightbox"
              role="dialog"
              aria-modal="true"
              onClick={() => setLightbox(null)}
            >
              <img
                class="md-lightbox-img"
                src={item().src}
                alt={item().alt}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </Portal>
        )}
      </Show>
    </section>
  )
}
