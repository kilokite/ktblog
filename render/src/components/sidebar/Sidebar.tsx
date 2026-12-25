import { For, Show, onCleanup, onMount, type JSX } from 'solid-js'
import type { SidebarCardKey } from '@server/lib/site-config-schema'
import ProfileCard from './ProfileCard'
import NowPlayingCard from './NowPlayingCard'
import LinkCard from './LinkCard'
import TagPoolCard from './TagPoolCard'
import PostAsideCard from './PostAsideCard'
import { useSiteConfig } from '../../lib/site-config'
import { usePostAside } from '../../lib/post-aside'
import {
  APPLE_FLUID,
  animateSidebarCardEnter,
  hasClientNavigated,
  prefersReducedMotion,
  readCurrentTranslate,
  spawnSidebarCardExit,
  spawnSidebarColumnExit,
} from '../../lib/page-transition'
import './Sidebar.scss'

const STICKY_TOP = 70
const STICKY_BOTTOM = 16

interface CardMetrics {
  top: number
  left: number
  width: number
  height: number
}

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
 * 持久化侧边栏：跨主站页面切换时常驻不销毁，
 * 仅对新增/消失的卡片播放进出场动画，并用 FLIP 平滑补位其余卡片。
 */
export default function Sidebar() {
  const siteConfig = useSiteConfig()
  const { postAside } = usePostAside()
  const cards = () => siteConfig().renderUi.sidebar.cards
  let el: HTMLElement | undefined

  function isCardVisible(key: SidebarCardKey): boolean {
    if (!cards()[key]) return false
    if (key === 'toc') return Boolean(postAside())
    return true
  }

  onMount(() => {
    if (!el) return
    const sidebar = el
    const metrics = new Map<string, CardMetrics>()
    const flipAnims = new WeakMap<HTMLElement, Animation>()

    const getSlots = () =>
      Array.from(sidebar.querySelectorAll<HTMLElement>(':scope > [data-sidebar-card]'))

    const snapshotAll = () => {
      metrics.clear()
      for (const slot of getSlots()) {
        const key = slot.dataset.sidebarCard
        if (!key || slot.offsetHeight <= 0) continue
        metrics.set(key, {
          top: slot.offsetTop,
          left: slot.offsetLeft,
          width: slot.offsetWidth,
          height: slot.offsetHeight,
        })
      }
    }

    /**
     * 对仍留在侧栏且相对坐标发生位移的卡片执行可打断的 FLIP 补位动画。
     * 基于 offsetTop / offsetLeft 计算，不受页面滚动、Hero 高度过渡与 html zoom 影响。
     */
    const runFlip = (skipKeys?: Set<string>) => {
      if (prefersReducedMotion()) {
        snapshotAll()
        return
      }
      const slots = getSlots()
      for (const slot of slots) {
        const key = slot.dataset.sidebarCard
        if (!key || skipKeys?.has(key)) continue
        const prev = metrics.get(key)
        const nextTop = slot.offsetTop
        const nextLeft = slot.offsetLeft
        const nextHeight = slot.offsetHeight
        if (!prev || nextHeight <= 0) continue

        // 仅当卡片在布局中真实发生位移时才执行 FLIP，避免干扰正在播放的入场动画
        const layoutDx = prev.left - nextLeft
        const layoutDy = prev.top - nextTop
        if (Math.abs(layoutDx) < 0.5 && Math.abs(layoutDy) < 0.5) continue

        const activeFlip = flipAnims.get(slot)
        const currentOffset = activeFlip ? readCurrentTranslate(slot) : { x: 0, y: 0 }
        const dx = layoutDx + currentOffset.x
        const dy = layoutDy + currentOffset.y

        activeFlip?.cancel()
        if (typeof slot.animate === 'function') {
          const anim = slot.animate(
            [
              { transform: `translate3d(${dx}px, ${dy}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: 460, easing: APPLE_FLUID },
          )
          flipAnims.set(slot, anim)
          anim.onfinish = () => {
            if (flipAnims.get(slot) === anim) flipAnims.delete(slot)
          }
          anim.oncancel = () => {
            if (flipAnims.get(slot) === anim) flipAnims.delete(slot)
          }
        }
      }
      snapshotAll()
    }

    // 初始化吸顶偏移与基线坐标；如果是从无侧栏页面（如 /profile）切回，则给卡片播级联入场
    syncStickyOffset(sidebar)
    snapshotAll()
    if (hasClientNavigated()) {
      const visible = getSlots().filter((slot) => slot.offsetHeight > 0)
      visible.forEach((slot, idx) => animateSidebarCardEnter(slot, idx * 45))
    }

    // 监听卡片插槽的增删：单卡退场走绝对幽灵快照，单卡入场走微缩去模糊，兄弟卡走 FLIP 补位
    const mo = new MutationObserver((records) => {
      const addedKeys = new Set<string>()
      const removedSlots: Array<{ node: HTMLElement; key: string }> = []

      for (const record of records) {
        for (const node of record.addedNodes) {
          if (
            node instanceof HTMLElement
            && node.dataset.sidebarCard
            && !node.dataset.sidebarGhost
          ) {
            addedKeys.add(node.dataset.sidebarCard)
          }
        }
        for (const node of record.removedNodes) {
          if (
            node instanceof HTMLElement
            && node.dataset.sidebarCard
            && !node.dataset.sidebarGhost
          ) {
            removedSlots.push({ node, key: node.dataset.sidebarCard })
          }
        }
      }

      if (addedKeys.size === 0 && removedSlots.length === 0) return

      for (const { node, key } of removedSlots) {
        const prev = metrics.get(key)
        if (prev) spawnSidebarCardExit(sidebar, node, prev)
      }

      const slots = getSlots()
      for (const slot of slots) {
        const key = slot.dataset.sidebarCard
        if (!key || !addedKeys.has(key)) continue
        if (slot.offsetHeight > 0) {
          // 首屏直接打开文章页水合后，PostAsideCard 轻柔淡入；客户端切页则播完整入场动效
          if (hasClientNavigated()) {
            animateSidebarCardEnter(slot, 30)
          } else if (!prefersReducedMotion() && typeof slot.animate === 'function') {
            slot.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: APPLE_FLUID })
          }
        }
      }

      runFlip(addedKeys)
      syncStickyOffset(sidebar)
    })
    mo.observe(sidebar, { childList: true })

    // 监听各卡片尺寸变化（如文章切篇导致目录高度变化、标签池异步渲染完成），同步 FLIP 补位
    const observedSlots = new WeakSet<HTMLElement>()
    const ro = new ResizeObserver(() => {
      for (const slot of getSlots()) {
        if (!observedSlots.has(slot)) {
          observedSlots.add(slot)
          ro.observe(slot)
        }
      }
      // 刚从 0 高度展开的卡片（如异步加载完成的标签池）在导航后也给轻柔入场
      const freshlyExpanded = new Set<string>()
      if (hasClientNavigated()) {
        for (const slot of getSlots()) {
          const key = slot.dataset.sidebarCard
          if (key && !metrics.has(key) && slot.offsetHeight > 0) {
            freshlyExpanded.add(key)
            animateSidebarCardEnter(slot, 20)
          }
        }
      }
      runFlip(freshlyExpanded)
      syncStickyOffset(sidebar)
    })
    ro.observe(sidebar)
    for (const slot of getSlots()) {
      observedSlots.add(slot)
      ro.observe(slot)
    }

    const onResize = () => {
      syncStickyOffset(sidebar)
      snapshotAll()
    }
    window.addEventListener('resize', onResize)

    onCleanup(() => {
      // 整个侧栏卸载（例如跳往 /profile）时，为当前可见卡片生成优雅退场快照
      if (hasClientNavigated()) {
        const visible = getSlots().filter((slot) => slot.offsetHeight > 0)
        spawnSidebarColumnExit(visible)
      }
      mo.disconnect()
      ro.disconnect()
      window.removeEventListener('resize', onResize)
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
    toc: () => (
      <Show when={postAside()}>
        {(state) => <PostAsideCard postId={state().postId} body={state().body} />}
      </Show>
    ),
  }

  return (
    <aside class="sidebar" ref={el}>
      <For each={siteConfig().renderUi.sidebar.cardOrder}>
        {(key) => (
          <Show when={isCardVisible(key)}>
            <div class="sidebar-slot" data-sidebar-card={key}>
              {renderCard[key]()}
            </div>
          </Show>
        )}
      </For>
    </aside>
  )
}
