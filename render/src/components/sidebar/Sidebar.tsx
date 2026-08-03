import { For, Show, type JSX, type ParentProps } from 'solid-js'
import type { SidebarCardKey } from '@server/lib/site-config-schema'
import ProfileCard from './ProfileCard'
import NowPlayingCard from './NowPlayingCard'
import LinkCard from './LinkCard'
import TagPoolCard from './TagPoolCard'
import { useSiteConfig } from '../../lib/site-config'
import './Sidebar.scss'

export default function Sidebar(props: ParentProps) {
  const siteConfig = useSiteConfig()
  const cards = () => siteConfig().renderUi.sidebar.cards

  const renderCard: Record<SidebarCardKey, () => JSX.Element> = {
    profile: () => <ProfileCard />,
    nowPlaying: () => <NowPlayingCard />,
    featuredLink: () => (
      <LinkCard
        title={siteConfig().renderUi.sidebar.featuredLink.title}
        description={siteConfig().renderUi.sidebar.featuredLink.description}
      />
    ),
    tagPool: () => <TagPoolCard />,
  }

  return (
    <aside class="sidebar">
      <For each={siteConfig().renderUi.sidebar.cardOrder}>
        {(key) => <Show when={cards()[key]}>{renderCard[key]()}</Show>}
      </For>
      {props.children}
    </aside>
  )
}
