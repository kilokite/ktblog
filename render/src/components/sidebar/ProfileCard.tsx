import { For, Show } from 'solid-js'
import { useSiteConfig } from '../../lib/site-config'
import './ProfileCard.scss'

export default function ProfileCard() {
  const siteConfig = useSiteConfig()
  const badges = () => siteConfig().renderUi.sidebar.badges

  return (
    <div class="profile-card">
      <div class="profile-header">
        <div class="profile-avatar-wrap">
          <img class="profile-avatar" src={siteConfig().avatarUrl} alt={siteConfig().nickname} />
        </div>
        <div class="profile-info">
          <span class="profile-name">{siteConfig().nickname}</span>
          <span class="profile-bio">{siteConfig().description}</span>
        </div>
      </div>
      <Show when={badges().length > 0}>
        <div class="profile-badges">
          <For each={badges()}>
            {(badge) => {
              const img = (
                <img
                  class="profile-badge"
                  classList={{ 'profile-badge--rounded': badge.rounded }}
                  src={badge.imageUrl}
                  alt={badge.title}
                  loading="lazy"
                />
              )
              return (
                <Show
                  when={badge.href}
                  fallback={
                    <span class="profile-badge-item" data-tooltip={badge.title || undefined}>
                      {img}
                    </span>
                  }
                >
                  <a
                    class="profile-badge-item profile-badge-link"
                    href={badge.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-tooltip={badge.title || undefined}
                  >
                    {img}
                  </a>
                </Show>
              )
            }}
          </For>
        </div>
      </Show>
    </div>
  )
}
