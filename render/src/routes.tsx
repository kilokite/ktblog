import { Route } from '@solidjs/router'
import { useApi } from './lib/api'
import { pageFromSearch } from './components/Pagination'
import {
  ARCHIVE_CACHE_KEY,
  FRIEND_LINKS_CACHE_KEY,
  filteredPostsKey,
  loadArchive,
  loadFilteredPosts,
  loadFriendLinks,
  loadPostDetail,
  loadPostList,
  postDetailKey,
  postListKey,
  preloadRouteCache,
} from './lib/route-cache'
import PostList from './pages/PostList'
import PostDetail from './pages/PostDetail'
import Archive from './pages/Archive'
import Profile from './pages/Profile'
import FilteredPostList from './pages/FilteredPostList'
import FriendLinks from './pages/FriendLinks'

export function Routes() {
  const api = useApi()
  return (
    <>
      <Route
        path="/"
        component={PostList}
        preload={({ location }) => {
          const page = pageFromSearch(location.search)
          preloadRouteCache(postListKey(page), () => loadPostList(api, page))
        }}
      />
      <Route
        path="/post/:slug"
        component={PostDetail}
        preload={({ params }) => {
          if (params.slug) {
            preloadRouteCache(postDetailKey(params.slug), () => loadPostDetail(api, params.slug))
          }
        }}
      />
      <Route
        path="/archive"
        component={Archive}
        preload={() => preloadRouteCache(ARCHIVE_CACHE_KEY, () => loadArchive(api))}
      />
      <Route path="/profile" component={Profile} />
      <Route
        path="/tag/:slug"
        component={FilteredPostList}
        preload={({ params, location }) => {
          const page = pageFromSearch(location.search)
          if (params.slug) {
            preloadRouteCache(filteredPostsKey('tag', params.slug, page), () =>
              loadFilteredPosts(api, 'tag', params.slug, page),
            )
          }
        }}
      />
      <Route
        path="/category/:slug"
        component={FilteredPostList}
        preload={({ params, location }) => {
          const page = pageFromSearch(location.search)
          if (params.slug) {
            preloadRouteCache(filteredPostsKey('category', params.slug, page), () =>
              loadFilteredPosts(api, 'category', params.slug, page),
            )
          }
        }}
      />
      <Route
        path="/series/:slug"
        component={FilteredPostList}
        preload={({ params, location }) => {
          const page = pageFromSearch(location.search)
          if (params.slug) {
            preloadRouteCache(filteredPostsKey('series', params.slug, page), () =>
              loadFilteredPosts(api, 'series', params.slug, page),
            )
          }
        }}
      />
      <Route
        path="/friends"
        component={FriendLinks}
        preload={() => preloadRouteCache(FRIEND_LINKS_CACHE_KEY, () => loadFriendLinks(api))}
      />
    </>
  )
}
