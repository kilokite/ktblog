import { For, Show } from 'solid-js'
import type { ProfileColumn } from '@server/lib/site-config-schema'
import './ProfileColumnList.scss'

function ColumnCard(props: { column: ProfileColumn }) {
  return (
    <div class="profile-column-card">
      <div class="profile-column-body">
        <Show when={props.column.label}>
          <div class="profile-column-label">{props.column.label}</div>
        </Show>
        <h2 class="profile-column-title">{props.column.title}</h2>
        <div class="profile-column-desc">{props.column.description}</div>
      </div>
      <Show when={props.column.imageUrl}>
        <img class="profile-column-image" src={props.column.imageUrl} alt="" />
      </Show>
    </div>
  )
}

export default function ProfileColumnList(props: { columns: ProfileColumn[] }) {
  return (
    <div class="profile-column-list">
      <For each={props.columns}>
        {(column) => <ColumnCard column={column} />}
      </For>
    </div>
  )
}
