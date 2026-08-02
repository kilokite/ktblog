import { For, Show } from 'solid-js'
import type { ProfileItem } from '@server/lib/site-config-schema'
import { symbolIconUrl, symbolIconSize } from '../../lib/utils'
import './ProfileItemList.scss'

function Item(props: { item: ProfileItem }) {
  return (
    <a
      class="profile-item-card"
      classList={{ 'profile-item-card--wide': !!props.item.imageUrl }}
      href={props.item.link}
      target="_blank"
      rel="noopener noreferrer"
    >
      <div class="profile-item-body">
        <div
          class="profile-item-icon"
          classList={{ 'profile-item-icon--lg': symbolIconSize(props.item.symbol) === 'lg' }}
          style={{ 'background-color': props.item.color }}
        >
          <Show when={symbolIconUrl(props.item.symbol)} fallback={<span>{props.item.symbol}</span>}>
            {(url) => <img src={url()} alt="" />}
          </Show>
        </div>
        <h2 class="profile-item-title">{props.item.title}</h2>
        <div class="profile-item-desc">{props.item.description}</div>
      </div>
      <Show when={props.item.imageUrl}>
        <img class="profile-item-image" src={props.item.imageUrl} alt="" />
      </Show>
    </a>
  )
}

export default function ProfileItemList(props: { items: ProfileItem[] }) {
  return (
    <div class="profile-item-list">
      <For each={props.items}>
        {(item) => <Item item={item} />}
      </For>
    </div>
  )
}
