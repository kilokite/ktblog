import { createResource, For, Show, Suspense } from 'solid-js'
import { useLocation } from '@solidjs/router'
import { Inbox } from 'lucide-solid'
import { useApi } from '../lib/api'
import { useSiteConfig } from '../lib/site-config'
import { fetchWithRouteCache, loadPostList, postListKey, writeRouteCache } from '../lib/route-cache'
import PostCard from '../components/PostCard'
import Loading from '../components/Loading'
import Pagination, { pageFromSearch, pageHref } from '../components/Pagination'
import './PostList.scss'

export default function PostList() {
  const api = useApi()
  const location = useLocation()
  const siteConfig = useSiteConfig()
  const page = () => pageFromSearch(location.search)
  const [data, { mutate }] = createResource(
    page,
    (p) => fetchWithRouteCache(postListKey(p), () => loadPostList(api, p), (fresh) => mutate(() => fresh)),
    { onHydrated: (p, { value }) => writeRouteCache(postListKey(p), value) },
  )

  return (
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
  )
}
