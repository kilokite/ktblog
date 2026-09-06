import { createEffect, createResource, createSignal, For, Show, Suspense } from 'solid-js'
import { A, useParams } from '@solidjs/router'
import { BookMarked, ChevronLeft, ChevronRight } from 'lucide-solid'
import { useApi } from '../lib/api'
import { enhanceCodeBlocks } from '../lib/code-copy'
import { fmtCount, fmtDate } from '../lib/utils'
import { recordPostView } from '../lib/views'
import Loading from '../components/Loading'
import Sidebar from '../components/sidebar/Sidebar'
import PostAsideCard from '../components/sidebar/PostAsideCard'
import CommentSection from '../components/CommentSection'
import './PostDetail.scss'

export default function PostDetail() {
  const params = useParams<{ slug: string }>()
  const api = useApi()
  const [bodyEl, setBodyEl] = createSignal<HTMLElement>()

  const [post] = createResource(
    () => params.slug,
    async (slug) => {
      const res = await api.posts[':slug'].$get({ param: { slug } })
      if (!res.ok) return null
      return res.json()
    },
  )
  const [viewCount, setViewCount] = createSignal<number>()

  // 正文挂载后为代码块注入复制按钮（仅客户端，切换文章时对新正文重跑）
  createEffect(() => {
    const el = bodyEl()
    if (el) enhanceCodeBlocks(el)
  })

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

  return (
    <section class="detail-grid">
      <main class="detail-article">
        <Suspense fallback={<Loading variant="detail" />}>
          <Show when={post()}>
            {(p) => {
              const data = p()
              const dateStr = fmtDate(data.publishedAt ?? data.createdAt)
              return (
                <>
                  <article class="article-card">
                    <header class="article-header">
                      <div class="article-meta">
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
                        {/* <Show when={data.author}>
                          {(author) => (
                            <div class="article-author">
                              <span class="author-name">{author().displayName}</span>
                            </div>
                          )}
                        </Show> */}
                        <span class="article-date">{dateStr}</span>
                        <span class="article-views">{fmtCount(viewCount() ?? data.viewCount)} 阅读</span>
                      </div>
                      <h1 class="article-title">{data.title}</h1>
                    </header>

                    <Show when={data.coverUrl}>
                      {(url) => (
                        <figure class="article-cover">
                          <img src={url()} alt="" />
                        </figure>
                      )}
                    </Show>
                    <div class="article-body" innerHTML={data.content} ref={setBodyEl} />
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
    </section>
  )
}
