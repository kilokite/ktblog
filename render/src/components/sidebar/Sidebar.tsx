import { For, Show, onCleanup, onMount, type JSX } from 'solid-js'
import type { SidebarCardKey } from '@server/lib/site-config-schema'
import ProfileCard from './ProfileCard'
import NowPlayingCard from './NowPlayingCard'
import LinkCard from './LinkCard'
import TagPoolCard from './TagPoolCard'
import { useSiteConfig } from '../../lib/site-config'
import './Sidebar.scss'

const STICKY_TOP = 70
const STICKY_BOTTOM = 16

/**
 * 按侧栏实际高度写入吸顶偏移：矮于视口时顶在 70px；高出时用负 top，
 * 随页面滚动露出底部，避免侧栏自己出现滚动条。
 * @param el 侧栏根节点
 */
function syncStickyOffset(el: HTMLElement) {
  const room = window.innerHeight - STICKY_TOP - STICKY_BOTTOM
  const overflow = el.offsetHeight - room
  el.style.setProperty(
    '--sidebar-sticky-top',
    `${overflow > 0 ? STICKY_TOP - overflow : STICKY_TOP}px`,
  )
}

/**
 * 按站点配置的 cardOrder 渲染侧边栏。
 * 文章目录卡仅文章页传入 toc，其它页面即使开启也不会显示。
 * @param props.toc 文章页专属的目录/点赞卡片
 */
export default function Sidebar(props: { toc?: JSX.Element }) {
  const siteConfig = useSiteConfig()
  const cards = () => siteConfig().renderUi.sidebar.cards
  let el: HTMLElement | undefined

  onMount(() => {
    if (!el) return
    const sync = () => {
      if (el) syncStickyOffset(el)
    }
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    window.addEventListener('resize', sync)
    onCleanup(() => {
      ro.disconnect()
      window.removeEventListener('resize', sync)
    })
  })

  const renderCard: Record<SidebarCardKey, () => JSX.Element | undefined> = {
    profile: () => <ProfileCard />,
    nowPlaying: () => <NowPlayingCard />,
    featuredLink: () => (
      <LinkCard
        title={siteConfig().renderUi.sidebar.featuredLink.title}
        description={siteConfig().renderUi.sidebar.featuredLink.description}
      />
    ),
    tagPool: () => <TagPoolCard />,
    toc: () => props.toc,
  }

  return (
    <aside class="sidebar" ref={el}>
      <For each={siteConfig().renderUi.sidebar.cardOrder}>
        {(key) => <Show when={cards()[key]}>{renderCard[key]()}</Show>}
      </For>
    </aside>
  )
}
