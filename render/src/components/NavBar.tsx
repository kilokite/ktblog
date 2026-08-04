import { createSignal, onCleanup, onMount } from 'solid-js'
import { A, useLocation } from '@solidjs/router'
import { For } from 'solid-js'
import { Sun } from 'lucide-solid'
import { useSiteConfig } from '../lib/site-config'
import './NavBar.scss'

const SCROLL_THRESHOLD = 8
const COMPACT_SCROLL_DELTA = 200

export default function NavBar() {
  const [scrolled, setScrolled] = createSignal(false)
  const [compact, setCompact] = createSignal(false)
  const location = useLocation()
  const siteConfig = useSiteConfig()
  const isPostPage = () => location.pathname.startsWith('/post/')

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
    onCleanup(() => window.removeEventListener('scroll', onScroll))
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
        <Sun size={24} aria-hidden="true" />
      </div>
    </nav>
  )
}
