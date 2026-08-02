import { Show } from 'solid-js'
import type { FriendLinkCard as CardConfig } from '@server/routes/friend-links'
import './FriendLinkCard.scss'

export interface FriendLinkData {
  id: string
  name: string
  url: string
  description: string | null
  card: CardConfig
  sortOrder: number
}

/**
 * 单张友链卡片，支持两种样式：
 * - solid：主题色背景 + 头像 + 站点名/描述
 * - plain：白底 + 主题色大字标题
 * 可选背景图（此时底部链接条使用毛玻璃 blur），以及按百分比定位的贴纸图。
 */
export default function FriendLinkCard(props: { link: FriendLinkData }) {
  const card = () => props.link.card

  /**
   * 自定义颜色以 CSS 变量下发；未设置的变量由样式表按 style 回退到主题色默认值。
   * 变量带 --fl- 前缀，避免和全局 token（如 index.scss 的 --card-bg）冲突。
   */
  const cssVars = () => {
    const c = card()
    const vars: Record<string, string> = { '--fl-color': c.color }
    if (c.backgroundColor) vars['--fl-bg'] = c.backgroundColor
    if (c.nameColor) vars['--fl-name'] = c.nameColor
    if (c.descriptionColor) vars['--fl-desc'] = c.descriptionColor
    if (c.urlBarColor) vars['--fl-bar'] = c.urlBarColor
    return vars
  }

  return (
    <a
      id={`friend-link-${props.link.id}`}
      class="friend-link-card"
      classList={{
        'style-solid': card().style === 'solid',
        'style-plain': card().style === 'plain',
        'has-bg': !!card().backgroundUrl,
      }}
      href={props.link.url}
      target="_blank"
      rel="noopener noreferrer"
      style={cssVars()}
    >
      <Show when={card().backgroundUrl}>
        <img class="card-bg" src={card().backgroundUrl} alt="" />
      </Show>

      <Show
        when={card().style === 'solid'}
        fallback={
          <div class="plain-body">
            <p class="plain-name">{props.link.name}</p>
            <Show when={props.link.description}>
              <p class="plain-desc">{props.link.description}</p>
            </Show>
          </div>
        }
      >
        <div class="solid-body">
          <Show when={card().avatarUrl}>
            <img class="avatar" src={card().avatarUrl} alt="" />
          </Show>
          <div class="solid-text">
            <p class="name">{props.link.name}</p>
            <Show when={props.link.description}>
              <p class="desc">{props.link.description}</p>
            </Show>
          </div>
        </div>
      </Show>

      <Show when={card().sticker}>
        {(sticker) => (
          <img
            class="sticker"
            src={sticker().url}
            alt=""
            style={{
              left: `${sticker().x}%`,
              top: `${sticker().y}%`,
              width: `${sticker().width}%`,
              transform: sticker().rotate ? `rotate(${sticker().rotate}deg)` : undefined,
            }}
          />
        )}
      </Show>

      <div class="url-bar">{props.link.url}</div>
    </a>
  )
}
