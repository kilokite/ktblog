import { createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import { A, useLocation } from '@solidjs/router'
import { For } from 'solid-js'
import { Moon, Sun } from 'lucide-solid'
import { toggleScheme } from '../lib/color-scheme'
import { useSiteConfig } from '../lib/site-config'
import './NavBar.scss'

const SCROLL_THRESHOLD = 8
const COMPACT_SCROLL_DELTA = 200
const ICON_OUT_MS = 160

export default function NavBar() {
  const [scrolled, setScrolled] = createSignal(false)
  const [compact, setCompact] = createSignal(false)
  const location = useLocation()
  const siteConfig = useSiteConfig()
  const isPostPage = () => location.pathname.startsWith('/post/')
  let toggleBtn: HTMLButtonElement | undefined
  let iconTimer: ReturnType<typeof setTimeout> | undefined

  /**
   * 当前图标缩小消失后再换配色，新图标从缩小态回到原大小。
   */
  function onToggle() {
    if (iconTimer) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      toggleScheme()
      return
    }
    toggleBtn?.classList.add('is-leaving')
    iconTimer = setTimeout(() => {
      iconTimer = undefined
      toggleScheme()
      requestAnimationFrame(() => toggleBtn?.classList.remove('is-leaving'))
    }, ICON_OUT_MS)
  }

  createEffect(() => {
    if (!isPostPage()) setCompact(false)
  })

  onMount(() => {
    let lastY = window.scrollY
    let downAccum = 0

    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > SCROLL_THRESHOLD)

      if (isPostPage()) {
        const delta = y - lastY
        if (delta > 0) {
          downAccum += delta
          if (downAccum >= COMPACT_SCROLL_DELTA) setCompact(true)
        } else {
          downAccum = 0
          setCompact(false)
        }
      } else {
        setCompact(false)
      }

      lastY = y
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    onCleanup(() => {
      window.removeEventListener('scroll', onScroll)
      clearTimeout(iconTimer)
    })
  })

  return (
    <nav classList={{ nav: true, 'nav--scrolled': scrolled(), 'nav--compact': compact() }}>
      <A href="/" class="nav-brand">
        <span class="brand-text">{siteConfig().renderUi.nav.brandLabel}</span>
      </A>
      <div class="nav-links">
        <For each={siteConfig().renderUi.nav.links}>
          {(link) => (
            <A href={link.href} class="nav-link">
              {link.label}
            </A>
          )}
        </For>
      </div>
      <div class="nav-actions">
        <button
          ref={toggleBtn}
          type="button"
          class="theme-toggle"
          aria-label="切换深色模式"
          onClick={onToggle}
        >
          <Sun class="theme-toggle-sun" size={24} aria-hidden="true" />
          <Moon class="theme-toggle-moon" size={24} aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}
