import { For, Show } from 'solid-js'
import type { ProfileTag } from '@server/lib/site-config-schema'
import { symbolIconUrl, symbolIconSize } from '../../lib/utils'
import './ProfileTagList.scss'

function Tag(props: { tag: ProfileTag }) {
  return (
    <div class="profile-tag">
      <span
        class="profile-tag-symbol"
        classList={{ 'profile-tag-symbol--lg': symbolIconSize(props.tag.symbol) === 'lg' }}
        style={{ color: props.tag.color }}
      >
        <Show when={symbolIconUrl(props.tag.symbol)} fallback={props.tag.symbol}>
          {(url) => <img src={url()} alt="" />}
        </Show>
      </span>
      <span class="profile-tag-text" style={{ color: props.tag.color }}>
        {props.tag.text}
      </span>
    </div>
  )
}

export default function ProfileTagList(props: { tags: ProfileTag[] }) {
  return (
    <div class="profile-tag-list">
      <For each={props.tags}>
        {(tag) => <Tag tag={tag} />}
      </For>
    </div>
  )
}
