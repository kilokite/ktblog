import { createResource, For, Suspense } from 'solid-js'
import { useApi } from '../lib/api'
import { FRIEND_LINKS_CACHE_KEY, fetchWithRouteCache, loadFriendLinks, writeRouteCache } from '../lib/route-cache'
import Loading from '../components/Loading'
import FriendLinkCard from '../components/FriendLinkCard'
import exchangeIcon from '../assets/friend-exchange-icon.svg'
import './PostList.scss'
import './FilteredPostList.scss'
import './FriendLinks.scss'

export default function FriendLinks() {
  const api = useApi()
  const [links, { mutate }] = createResource(
    () => fetchWithRouteCache(FRIEND_LINKS_CACHE_KEY, () => loadFriendLinks(api), (fresh) => mutate(() => fresh)),
    { onHydrated: (_, { value }) => writeRouteCache(FRIEND_LINKS_CACHE_KEY, value) },
  )

  return (
    <div class="filtered-page">
      <header class="filtered-hero">
        <h1>友链</h1>
      </header>
      <div class="posts-main">
        <Suspense fallback={<Loading />}>
          <div class="friend-grid">
            <div class="friend-panel friend-cta-card">
              <span class="cta-circle cta-circle-blue" />
              <span class="cta-circle cta-circle-yellow" />
              <h2>把你的博客添加于此？</h2>
              <button type="button" class="cta-button">
                <img src={exchangeIcon} alt="" />
                <span class="cta-button-label">交换友链</span>
              </button>
            </div>
            <div class="friend-panel friend-colors-card">
              <For each={links()}>
                {(link) => (
                  <button
                    type="button"
                    class="color-dot"
                    classList={{ hollow: link.card.style === 'plain' }}
                    style={{ '--dot-color': link.card.color }}
                    data-tooltip={link.name}
                    onClick={() =>
                      document
                        .getElementById(`friend-link-${link.id}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    }
                  />
                )}
              </For>
            </div>
            <For each={links()}>{(link) => <FriendLinkCard link={link} />}</For>
          </div>
        </Suspense>
      </div>
    </div>
  )
}
