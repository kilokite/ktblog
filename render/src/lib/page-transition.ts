import { createComputed, createEffect, onCleanup, untrack } from 'solid-js'
import { useLocation } from '@solidjs/router'

/** Apple 流体减速曲线：快速响应、细腻收尾，适合内容与卡片入场 */
export const APPLE_SPRING = 'cubic-bezier(0.22, 1, 0.36, 1)'

/** Apple iOS Sheet / 导航流体曲线：零回弹、丝滑跟手，适合 FLIP 补位、Hero 伸缩与退场 */
export const APPLE_FLUID = 'cubic-bezier(0.32, 0.72, 0, 1)'

export interface PageTransition {
  keyframes: Keyframe[]
  options: KeyframeAnimationOptions
  staggerSelector?: string
  staggerMs?: number
  maxStagger?: number
}

let navigated = false

/** 返回当前会话是否已发生过客户端路由跳转（首屏 SSR 水合阶段为 false） */
export function hasClientNavigated(): boolean {
  return navigated
}

/** 是否启用减弱动态效果 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** 获取根节点 CSS zoom 缩放系数（供 fixed 退场浮层精确对齐屏幕坐标） */
export function getRootZoom(): number {
  if (typeof window === 'undefined') return 1
  const raw = Number.parseFloat(getComputedStyle(document.documentElement).zoom || '1')
  return Number.isFinite(raw) && raw > 0 ? raw : 1
}

/**
 * 读取元素当前动画中正在生效的 translate 偏移量，
 * 使连续快速切页触发 FLIP 时能从当前视觉位置平滑接管，避免瞬移。
 * @param el 目标元素
 */
export function readCurrentTranslate(el: HTMLElement): { x: number; y: number } {
  const transform = getComputedStyle(el).transform
  if (!transform || transform === 'none') return { x: 0, y: 0 }
  try {
    const matrix = new DOMMatrixReadOnly(transform)
    return { x: matrix.m41, y: matrix.m42 }
  } catch {
    return { x: 0, y: 0 }
  }
}

const ENTER_POST: PageTransition = {
  keyframes: [
    { opacity: 0, transform: 'translate3d(0, 16px, 0) scale(0.99)' },
    { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
  ],
  options: { duration: 420, easing: APPLE_SPRING },
}

const EXIT_POST: PageTransition = {
  keyframes: [
    { opacity: 0, transform: 'translate3d(0, -10px, 0) scale(0.994)' },
    { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
  ],
  options: { duration: 380, easing: APPLE_SPRING },
  staggerSelector: '.post-card, .friend-panel, .friend-link-card',
  staggerMs: 32,
  maxStagger: 4,
}

const SWITCH_LIST: PageTransition = {
  keyframes: [
    { opacity: 0, transform: 'translate3d(0, 12px, 0)' },
    { opacity: 1, transform: 'translate3d(0, 0, 0)' },
  ],
  options: { duration: 380, easing: APPLE_SPRING },
  staggerSelector: '.post-card, .friend-panel, .friend-link-card',
  staggerMs: 30,
  maxStagger: 4,
}

const SWITCH_POST: PageTransition = {
  keyframes: [
    { opacity: 0, transform: 'translate3d(0, 12px, 0) scale(0.994)' },
    { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
  ],
  options: { duration: 380, easing: APPLE_SPRING },
}

const ENTER_PROFILE: PageTransition = {
  keyframes: [
    { opacity: 0, transform: 'translate3d(0, 16px, 0) scale(0.988)' },
    { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
  ],
  options: { duration: 460, easing: APPLE_SPRING },
  staggerSelector: '.profile-info, .profile-content > *',
  staggerMs: 40,
  maxStagger: 5,
}

/**
 * 按来源与目标路径解析主内容区动效方案；返回 null 表示不播放。
 * @param from 离开的 pathname
 * @param to 进入的 pathname
 */
export function resolvePageTransition(from: string, to: string): PageTransition | null {
  if (from === to) return null
  if (to === '/profile') return ENTER_PROFILE
  if (from.startsWith('/post/') && to.startsWith('/post/')) return SWITCH_POST
  if (to.startsWith('/post/')) return ENTER_POST
  if (from.startsWith('/post/')) return EXIT_POST
  return SWITCH_LIST
}

const READY_CONTENT_SELECTOR =
  '.article-card, .article-empty, .archive-container, .post-card, .posts-empty, .friend-grid, .profile-layout'

function isContentReady(el: HTMLElement): boolean {
  if (!el.querySelector(READY_CONTENT_SELECTOR)) return false
  const compactH1 = el.querySelector('.filtered-hero h1')
  if (compactH1 && !compactH1.textContent?.trim()) return false
  return true
}

interface FooterSnapshot {
  top: number
  left: number
  width: number
  height: number
  viewportH: number
}

/**
 * 采集页脚在当前视口中的视觉几何快照（含进行中的 transform 偏移）。
 * @param el 页脚或正在退场的页脚幽灵元素
 * @returns 页脚几何与当前视口高度
 */
function snapshotFooter(el: HTMLElement): FooterSnapshot {
  const rect = el.getBoundingClientRect()
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    viewportH: window.innerHeight,
  }
}

/**
 * 监听客户端路由 pathname 变化，为主内容区与页脚提供：
 * 1. 切换前对旧内容做底层柔和交叉淡出（消除空白帧闪烁）；
 * 2. 异步冷加载期间锁定容器最小高度（防止页脚在骨架屏阶段提前跳进视口）；
 * 3. 新内容就绪后立即释放高度锁，为内容播一次方向化入场，并为页脚做 FLIP 进出场过渡。
 * @param getEl 获取主内容容器元素（.site-main / .page-stage）
 * @param getWrap 获取主内容外层定位包裹容器（.site-main-wrap / .page-stage-wrap）
 * @param getFooter 获取全局页脚元素（.site-footer）
 */
export function usePageTransition(
  getEl: () => HTMLElement | undefined,
  getWrap: () => HTMLElement | undefined,
  getFooter?: () => HTMLElement | undefined,
) {
  const location = useLocation()
  let computedPrev = untrack(() => location.pathname)
  let effectPrev = computedPrev
  let activeAnims: Animation[] = []
  let activeFooterAnim: Animation | null = null
  let activeGhost: HTMLElement | null = null
  let activeFooterGhost: HTMLElement | null = null
  let lockedWrap: HTMLElement | null = null
  let revealObserver: MutationObserver | null = null
  let revealTimer: ReturnType<typeof setTimeout> | undefined
  let pendingGhost: { clone: HTMLElement; height: number; wrap: HTMLElement } | null = null
  let pendingFooter: FooterSnapshot | null = null

  function clearGhost() {
    activeGhost?.remove()
    activeGhost = null
  }

  function clearFooterGhost() {
    activeFooterGhost?.remove()
    activeFooterGhost = null
  }

  function clearFooterAnim() {
    activeFooterAnim?.cancel()
    activeFooterAnim = null
  }

  function releaseHeightLock() {
    if (lockedWrap) {
      lockedWrap.style.minHeight = ''
      lockedWrap = null
    }
  }

  function stopReveal() {
    revealObserver?.disconnect()
    revealObserver = null
    if (revealTimer !== undefined) {
      clearTimeout(revealTimer)
      revealTimer = undefined
    }
  }

  function cancelAll() {
    stopReveal()
    for (const anim of activeAnims) anim.cancel()
    activeAnims = []
    clearFooterAnim()
    clearGhost()
    clearFooterGhost()
    releaseHeightLock()
  }

  /**
   * 在页面高度变化导致页脚位置跳变时，执行可打断的页脚 FLIP 进场或固定浮层退场。
   * @param footer 页脚元素
   * @param prev 切换前或解锁前采集的页脚视觉快照
   */
  function animateFooterTransition(
    footer: HTMLElement | undefined,
    prev: FooterSnapshot | null,
  ) {
    if (!footer || !prev || typeof footer.animate !== 'function') return
    clearFooterAnim()
    clearFooterGhost()

    const next = footer.getBoundingClientRect()
    const vh = window.innerHeight
    const zoom = getRootZoom()
    const wasVisible = prev.top < prev.viewportH - 1
    const isVisible = next.top < vh - 1

    if (!wasVisible && !isVisible) return

    if (isVisible) {
      const startTop = wasVisible ? prev.top : vh
      const dyScreen = startTop - next.top
      if (Math.abs(dyScreen) < 1) return
      const anim = footer.animate(
        [
          { transform: `translate3d(0, ${dyScreen / zoom}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        { duration: 500, easing: APPLE_FLUID },
      )
      activeFooterAnim = anim
      const finish = () => {
        if (activeFooterAnim === anim) activeFooterAnim = null
      }
      anim.onfinish = finish
      anim.oncancel = finish
      return
    }

    // 页脚原本在视口内（离开短页），新页面将其推到视口下方时，用固定快照平滑向下滑出
    const exitScreen = vh - prev.top
    if (exitScreen < 2) return
    const ghost = footer.cloneNode(true) as HTMLElement
    ghost.setAttribute('aria-hidden', 'true')
    ghost.setAttribute('inert', '')
    Object.assign(ghost.style, {
      position: 'fixed',
      top: `${prev.top / zoom}px`,
      left: `${prev.left / zoom}px`,
      width: `${prev.width / zoom}px`,
      margin: '0',
      pointerEvents: 'none',
      zIndex: '2',
    })
    document.body.appendChild(ghost)
    activeFooterGhost = ghost

    if (typeof ghost.animate !== 'function') {
      clearFooterGhost()
      return
    }
    const anim = ghost.animate(
      [
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        { transform: `translate3d(0, ${exitScreen / zoom}px, 0)`, opacity: 0 },
      ],
      { duration: 280, easing: APPLE_FLUID, fill: 'forwards' },
    )
    const cleanup = () => {
      if (activeFooterGhost === ghost) activeFooterGhost = null
      ghost.remove()
    }
    anim.onfinish = cleanup
    anim.oncancel = cleanup
  }

  function playEnterOnce(el: HTMLElement, spec: PageTransition) {
    if (typeof el.animate !== 'function') return
    activeAnims.push(el.animate(spec.keyframes, spec.options))

    const compactTitle = el.querySelector<HTMLElement>('.filtered-hero h1')
    if (compactTitle && compactTitle.textContent?.trim() && typeof compactTitle.animate === 'function') {
      activeAnims.push(
        compactTitle.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 400, delay: 30, easing: APPLE_SPRING, fill: 'backwards' },
        ),
      )
    }

    if (spec.staggerSelector) {
      const items = Array.from(el.querySelectorAll<HTMLElement>(spec.staggerSelector))
        .slice(0, spec.maxStagger ?? 4)
      const step = spec.staggerMs ?? 32
      items.forEach((item, idx) => {
        if (idx === 0 || typeof item.animate !== 'function') return
        activeAnims.push(
          item.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: 340,
              delay: idx * step,
              easing: APPLE_SPRING,
              fill: 'backwards',
            },
          ),
        )
      })
    }
  }

  // 在 Solid 卸载旧路由前的纯计算阶段同步记录导航状态并抓取旧页面与页脚快照
  createComputed(() => {
    const to = location.pathname
    const from = computedPrev
    if (to === from) return
    computedPrev = to
    navigated = true

    if (prefersReducedMotion()) return
    const footer = getFooter?.()
    pendingFooter = footer ? snapshotFooter(activeFooterGhost ?? footer) : null

    // 同为侧栏页互切时在 .site-main-wrap 内做底层交叉淡出与冷加载高度锁定
    const sameShell = from !== '/profile' && to !== '/profile'
    const el = getEl()
    const wrap = getWrap()
    if (sameShell && el && wrap && el.offsetHeight > 0 && isContentReady(el)) {
      const clone = el.cloneNode(true) as HTMLElement
      pendingGhost = { clone, height: el.offsetHeight, wrap }
    } else {
      pendingGhost = null
    }
  })

  createEffect(() => {
    const to = location.pathname
    const from = effectPrev
    effectPrev = to
    if (from === to) return

    const snapshot = pendingGhost
    const footerSnapshot = pendingFooter
    pendingGhost = null
    pendingFooter = null
    cancelAll()
    if (prefersReducedMotion()) return

    const el = getEl()
    const wrap = getWrap()
    const footer = getFooter?.()
    const spec = resolvePageTransition(from, to)
    if (!el || !spec) return

    // 1. 若有旧页快照且仍在同一壳层：在底层柔和淡出旧内容
    if (snapshot && wrap && snapshot.wrap === wrap) {
      const ghost = snapshot.clone
      ghost.className = 'page-exit-ghost'
      ghost.setAttribute('aria-hidden', 'true')
      const maxGhostH = Math.min(snapshot.height, Math.max(window.innerHeight, 900))
      Object.assign(ghost.style, {
        position: 'absolute',
        top: '0',
        left: '0',
        width: '100%',
        maxHeight: `${maxGhostH}px`,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: '0',
        transformOrigin: '50% 0%',
      })
      wrap.appendChild(ghost)
      activeGhost = ghost

      if (typeof ghost.animate === 'function') {
        const exitAnim = ghost.animate(
          [
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
            { opacity: 0, transform: 'translate3d(0, -4px, 0) scale(0.992)' },
          ],
          { duration: 200, easing: APPLE_FLUID, fill: 'forwards' },
        )
        const cleanupGhost = () => {
          if (activeGhost === ghost) activeGhost = null
          ghost.remove()
        }
        exitAnim.onfinish = cleanupGhost
        exitAnim.oncancel = cleanupGhost
      } else {
        clearGhost()
      }
    }

    // 2. 命中缓存（内容已同步就绪）：不锁高度，直接播入场并平滑过渡页脚
    if (isContentReady(el)) {
      playEnterOnce(el, spec)
      animateFooterTransition(footer, footerSnapshot)
      return
    }

    // 3. 冷加载（正在显示延迟淡入的骨架屏）：等待真实内容落位期间锁定容器最小高度
    if (snapshot && wrap && snapshot.wrap === wrap) {
      const zoom = getRootZoom()
      const footerWasOffscreen =
        !footerSnapshot || footerSnapshot.top >= footerSnapshot.viewportH - 1
      const minH = footerWasOffscreen
        ? Math.max(snapshot.height, Math.ceil(window.innerHeight / zoom))
        : snapshot.height
      wrap.style.minHeight = `${minH}px`
      lockedWrap = wrap
    }

    revealObserver = new MutationObserver(() => {
      if (!isContentReady(el)) return
      stopReveal()
      const liveFooter = getFooter?.()
      const preUnlockFooter = liveFooter ? snapshotFooter(liveFooter) : footerSnapshot
      releaseHeightLock()
      playEnterOnce(el, spec)
      animateFooterTransition(liveFooter, preUnlockFooter)
    })
    revealObserver.observe(el, { childList: true, subtree: true, characterData: true })
    revealTimer = setTimeout(() => {
      stopReveal()
      const liveFooter = getFooter?.()
      const preUnlockFooter = liveFooter ? snapshotFooter(liveFooter) : footerSnapshot
      releaseHeightLock()
      animateFooterTransition(liveFooter, preUnlockFooter)
    }, 2000)
  })

  onCleanup(cancelAll)
}

/**
 * 播放单张侧栏卡片的 Apple 风格入场动画（微缩 + 上浮 + 轻微去模糊）。
 * @param el 侧栏卡片插槽元素
 * @param delayMs 级联延迟（毫秒）
 */
export function animateSidebarCardEnter(el: HTMLElement, delayMs = 0): Animation | null {
  if (prefersReducedMotion() || typeof el.animate !== 'function') return null
  return el.animate(
    [
      { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.95)', filter: 'blur(5px)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', filter: 'blur(0px)' },
    ],
    {
      duration: 460,
      delay: delayMs,
      easing: APPLE_SPRING,
      fill: delayMs > 0 ? 'backwards' : 'none',
    },
  )
}

/**
 * 在侧栏内部为即将消失的单张卡片生成绝对定位幽灵快照并播放退场动效，
 * 动画结束后自动清理，不干扰 Solid 节点树。
 * @param sidebar 侧栏容器
 * @param sourceEl 被移除的卡片插槽元素
 * @param rect 移除前相对侧栏的几何信息
 */
export function spawnSidebarCardExit(
  sidebar: HTMLElement,
  sourceEl: HTMLElement,
  rect: { top: number; left: number; width: number; height: number },
) {
  if (prefersReducedMotion() || rect.height <= 0 || rect.width <= 0) return
  const ghost = sourceEl.cloneNode(true) as HTMLElement
  ghost.dataset.sidebarGhost = '1'
  ghost.removeAttribute('data-sidebar-card')
  ghost.setAttribute('aria-hidden', 'true')
  Object.assign(ghost.style, {
    position: 'absolute',
    top: `${rect.top}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    pointerEvents: 'none',
    zIndex: '0',
    transformOrigin: '50% 20%',
  })
  sidebar.appendChild(ghost)

  if (typeof ghost.animate !== 'function') {
    ghost.remove()
    return
  }
  const anim = ghost.animate(
    [
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', filter: 'blur(0px)' },
      { opacity: 0, transform: 'translate3d(0, -8px, 0) scale(0.94)', filter: 'blur(6px)' },
    ],
    { duration: 260, easing: APPLE_FLUID, fill: 'forwards' },
  )
  const cleanup = () => ghost.remove()
  anim.onfinish = cleanup
  anim.oncancel = cleanup
}

/**
 * 整个侧栏即将卸载（如跳往 /profile）时，在 document.body 上用 fixed 快照逐张优雅退场。
 * @param cards 当前可见的侧栏卡片插槽元素列表
 */
export function spawnSidebarColumnExit(cards: HTMLElement[]) {
  if (prefersReducedMotion() || cards.length === 0) return
  const zoom = getRootZoom()
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
    zIndex: '2',
    overflow: 'hidden',
  })

  const anims: Animation[] = []
  cards.forEach((card, idx) => {
    const rect = card.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const ghost = card.cloneNode(true) as HTMLElement
    ghost.removeAttribute('data-sidebar-card')
    Object.assign(ghost.style, {
      position: 'fixed',
      top: `${rect.top / zoom}px`,
      left: `${rect.left / zoom}px`,
      width: `${rect.width / zoom}px`,
      height: `${rect.height / zoom}px`,
      margin: '0',
      pointerEvents: 'none',
      transformOrigin: '50% 25%',
    })
    layer.appendChild(ghost)
    if (typeof ghost.animate === 'function') {
      anims.push(
        ghost.animate(
          [
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', filter: 'blur(0px)' },
            { opacity: 0, transform: 'translate3d(18px, 0, 0) scale(0.95)', filter: 'blur(5px)' },
          ],
          {
            duration: 260,
            delay: idx * 35,
            easing: APPLE_FLUID,
            fill: 'forwards',
          },
        ),
      )
    }
  })

  if (layer.childElementCount === 0) return
  document.body.appendChild(layer)
  if (anims.length === 0) {
    layer.remove()
    return
  }
  Promise.allSettled(anims.map((a) => a.finished)).finally(() => layer.remove())
}
