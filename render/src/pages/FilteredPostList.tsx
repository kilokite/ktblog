import { createMemo, createResource, For, Show, Suspense } from 'solid-js'
import { useLocation, useParams } from '@solidjs/router'
import { Inbox } from 'lucide-solid'
import { useApi } from '../lib/api'
import { useSiteConfig } from '../lib/site-config'
import PostCard from '../components/PostCard'
import Loading from '../components/Loading'
import Sidebar from '../components/sidebar/Sidebar'
import Pagination, { pageFromSearch, pageHref } from '../components/Pagination'
import './PostList.scss'
import './FilteredPostList.scss'

/**
 * 标签、分类与系列的文章列表页。
 * 由于文章筛选接口只接受 id，会先从对应列表接口按 slug 解析出条目，
 * 再拉取该条目下的已发布文章；条目名称作为页面大标题展示在 hero 背景上。
 */
export default function FilteredPostList() {
  const api = useApi()
  const params = useParams()
  const location = useLocation()
  const siteConfig = useSiteConfig()

  const source = createMemo(() => ({
    kind: location.pathname.startsWith('/tag/')
      ? ('tag' as const)
      : location.pathname.startsWith('/series/')
        ? ('series' as const)
        : ('category' as const),
    slug: params.slug,
    page: pageFromSearch(location.search),
  }))

  const [data] = createResource(source, async ({ kind, slug, page }) => {
    const listRes = kind === 'tag'
      ? await api.tags.$get()
      : kind === 'series'
        ? await api.series.$get()
        : await api.categories.$get()
    if (!listRes.ok) return null
    const rawEntry = (await listRes.json()).find((entry) => entry.slug === slug)
    if (!rawEntry) return null
    const entry = {
      ...rawEntry,
      name: 'title' in rawEntry ? rawEntry.title : rawEntry.name,
    }

    const res = await api.posts.$get({
      query: {
        page: String(page),
        ...(kind === 'tag'
          ? { tagId: entry.id }
          : kind === 'series'
            ? { seriesId: entry.id }
            : { categoryId: entry.id }),
      },
    })
    if (!res.ok) return null
    return { entry, ...(await res.json()) }
  })

  return (
    // 页面过渡的 Transition 只支持单个子元素，必须保持唯一根节点
    <div>
      <header class="filtered-hero">
        {/* 独立 Suspense，避免标题读取 resource 时挂起 App 顶层的页面过渡 */}
        <Suspense>
          <h1>{data()?.entry.name}</h1>
        </Suspense>
      </header>
      <section class="content-grid">
        <div class="posts-main">
          <Suspense fallback={<Loading />}>
            <Show when={data()}>
              {(d) => (
                <>
                  <For
                    each={d().posts}
                    fallback={
                      <div class="posts-empty">
                        <Inbox size={32} aria-hidden="true" />
                        <p>{siteConfig().renderUi.messages.noPosts}</p>
                      </div>
                    }
                  >
                    {(post) => <PostCard post={post} />}
                  </For>
                  <Pagination
                    variant="card"
                    page={d().page}
                    total={d().total}
                    size={d().size}
                    hrefFor={(p) => pageHref(location.pathname, p)}
                    onNavigate={() =>
                      document.querySelector('.posts-main')?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      })
                    }
                  />
                </>
              )}
            </Show>
          </Suspense>
        </div>
        <Sidebar />
      </section>
    </div>
  )
}
