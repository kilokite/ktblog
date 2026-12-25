import { createMemo, createResource, For, Show, Suspense } from 'solid-js'
import { useLocation, useParams } from '@solidjs/router'
import { Inbox } from 'lucide-solid'
import { useApi } from '../lib/api'
import { useSiteConfig } from '../lib/site-config'
import { fetchWithRouteCache, filteredPostsKey, loadFilteredPosts, writeRouteCache } from '../lib/route-cache'
import PostCard from '../components/PostCard'
import Loading from '../components/Loading'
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

  const [data, { mutate }] = createResource(
    source,
    ({ kind, slug, page }) =>
      fetchWithRouteCache(
        filteredPostsKey(kind, slug, page),
        () => loadFilteredPosts(api, kind, slug, page),
        (fresh) => mutate(() => fresh),
      ),
    {
      onHydrated: ({ kind, slug, page }, { value }) =>
        writeRouteCache(filteredPostsKey(kind, slug, page), value),
    },
  )

  return (
    <div class="filtered-page">
      <header class="filtered-hero">
        <Suspense>
          <h1>{data()?.entry.name}</h1>
        </Suspense>
      </header>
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
    </div>
  )
}
