import { createResource, For, Show, Suspense } from 'solid-js'
import { useLocation } from '@solidjs/router'
import { Inbox } from 'lucide-solid'
import { useApi } from '../lib/api'
import { useSiteConfig } from '../lib/site-config'
import PostCard from '../components/PostCard'
import Loading from '../components/Loading'
import Sidebar from '../components/sidebar/Sidebar'
import Pagination, { pageFromSearch, pageHref } from '../components/Pagination'
import './PostList.scss'

export default function PostList() {
  const api = useApi()
  const location = useLocation()
  const siteConfig = useSiteConfig()
  const page = () => pageFromSearch(location.search)
  const [data] = createResource(page, async (page) => {
    const res = await api.posts.$get({ query: { page: String(page) } })
    if (!res.ok) return null
    return res.json()
  })

  return (
    <>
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
    </>
  )
}
