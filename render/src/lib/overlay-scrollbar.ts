import './overlay-scrollbar.scss'

const MIN_THUMB = 28
const HIDE_DELAY = 5000

type Axis = 'vertical' | 'horizontal'

interface OverlayBar {
  axis: Axis
  track: HTMLDivElement
  thumb: HTMLDivElement
  dragging: boolean
}

interface ScrollInstance {
  el: HTMLElement
  root: boolean
  bars: OverlayBar[]
  onScroll: () => void
  ro: ResizeObserver
  hideTimer?: ReturnType<typeof setTimeout>
}

const instances = new WeakMap<HTMLElement, ScrollInstance>()
const attached = new Set<HTMLElement>()

function getScrollRoot(): HTMLElement {
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement
}

function isScrollRoot(el: HTMLElement) {
  const root = getScrollRoot()
  return el === root || el === document.documentElement || el === document.body
}

function hasScrollOverflow(el: HTMLElement, axis: Axis) {
  return axis === 'vertical'
    ? el.scrollHeight > el.clientHeight + 1
    : el.scrollWidth > el.clientWidth + 1
}

function canScroll(el: HTMLElement, axis: Axis) {
  if (isScrollRoot(el)) return hasScrollOverflow(el, axis)
  // 显式关闭自定义滚动条的区域（如 profile 右侧列表）
  if (el.classList.contains('no-overlay-scrollbar')) return false

  const style = getComputedStyle(el)
  const overflow = axis === 'vertical' ? style.overflowY : style.overflowX
  if (!['auto', 'scroll', 'overlay'].includes(overflow)) return false
  return hasScrollOverflow(el, axis)
}

function markVisible(instance: ScrollInstance) {
  for (const bar of instance.bars) {
    bar.track.classList.add('overlay-scrollbar--visible')
  }

  if (instance.hideTimer) clearTimeout(instance.hideTimer)
  instance.hideTimer = setTimeout(() => {
    for (const bar of instance.bars) {
      if (!bar.dragging) bar.track.classList.remove('overlay-scrollbar--visible')
    }
  }, HIDE_DELAY)
}

function trackSize(bar: OverlayBar, vertical: boolean) {
  const measured = vertical ? bar.track.clientHeight : bar.track.clientWidth
  if (measured > 0) return measured
  if (!bar.track.classList.contains('overlay-scrollbar--root')) return measured
  return vertical ? window.innerHeight : window.innerWidth
}

function updateBar(el: HTMLElement, bar: OverlayBar) {
  const vertical = bar.axis === 'vertical'
  const scrollSize = vertical ? el.scrollHeight : el.scrollWidth
  const clientSize = vertical ? el.clientHeight : el.clientWidth
  const scrollPos = vertical ? el.scrollTop : el.scrollLeft
  const size = trackSize(bar, vertical)

  if (size <= 0 || scrollSize <= clientSize) {
    bar.track.style.display = 'none'
    return
  }

  bar.track.style.display = ''
  const thumbSize = Math.max(MIN_THUMB, (clientSize / scrollSize) * size)
  const maxOffset = Math.max(size - thumbSize, 0)
  const maxScroll = scrollSize - clientSize
  const offset = maxScroll > 0 ? (scrollPos / maxScroll) * maxOffset : 0

  if (vertical) {
    bar.thumb.style.height = `${thumbSize}px`
    bar.thumb.style.width = ''
    bar.thumb.style.transform = `translateY(${offset}px)`
  } else {
    bar.thumb.style.width = `${thumbSize}px`
    bar.thumb.style.height = ''
    bar.thumb.style.transform = `translateX(${offset}px)`
  }
}

/**
 * 以指定的滚动偏移滚动元素，绕过全局 scroll-behavior: smooth 以保证拖动即时跟手。
 */
function scrollInstant(el: HTMLElement, root: boolean, vertical: boolean, value: number) {
  const options: ScrollToOptions = { behavior: 'instant' as ScrollBehavior }
  if (vertical) options.top = value
  else options.left = value

  if (root) window.scrollTo(options)
  else el.scrollTo(options)
}

function bindDrag(el: HTMLElement, bar: OverlayBar, root: boolean) {
  const vertical = bar.axis === 'vertical'

  bar.thumb.addEventListener('pointerenter', () => {
    const instance = instances.get(el)
    if (instance) markVisible(instance)
  })

  bar.thumb.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault()
    event.stopPropagation()

    bar.dragging = true
    bar.track.classList.add('overlay-scrollbar--visible')
    bar.thumb.setPointerCapture(event.pointerId)
    document.documentElement.classList.add('overlay-scrollbar-dragging')

    // 记录按住点在滑块内的偏移，之后按“滑块应到达的轨道位置”反推滚动量
    const thumbRect = bar.thumb.getBoundingClientRect()
    const grabOffset = vertical ? event.clientY - thumbRect.top : event.clientX - thumbRect.left

    const onMove = (moveEvent: PointerEvent) => {
      const trackRect = bar.track.getBoundingClientRect()
      const size = trackSize(bar, vertical)
      const scrollSize = vertical ? el.scrollHeight : el.scrollWidth
      const clientSize = vertical ? el.clientHeight : el.clientWidth
      const thumbSize = Math.max(MIN_THUMB, (clientSize / scrollSize) * size)
      const maxOffset = Math.max(size - thumbSize, 0)
      const maxScroll = scrollSize - clientSize
      if (maxOffset <= 0) return

      const pointerPos = vertical ? moveEvent.clientY : moveEvent.clientX
      const trackStart = vertical ? trackRect.top : trackRect.left
      const thumbOffset = pointerPos - trackStart - grabOffset
      const ratio = Math.min(Math.max(thumbOffset / maxOffset, 0), 1)
      scrollInstant(el, root, vertical, ratio * maxScroll)
    }

    const finish = () => {
      bar.dragging = false
      bar.thumb.removeEventListener('pointermove', onMove)
      bar.thumb.removeEventListener('pointerup', finish)
      bar.thumb.removeEventListener('lostpointercapture', finish)
      document.documentElement.classList.remove('overlay-scrollbar-dragging')
      const instance = instances.get(el)
      if (instance) markVisible(instance)
    }

    bar.thumb.addEventListener('pointermove', onMove)
    bar.thumb.addEventListener('pointerup', finish)
    bar.thumb.addEventListener('lostpointercapture', finish)
  })
}

function createBar(el: HTMLElement, axis: Axis, root: boolean): OverlayBar {
  const track = document.createElement('div')
  track.className = `overlay-scrollbar overlay-scrollbar--${axis}${root ? ' overlay-scrollbar--root' : ''}`
  track.setAttribute('aria-hidden', 'true')

  const thumb = document.createElement('div')
  thumb.className = 'overlay-scrollbar__thumb'
  track.appendChild(thumb)

  if (root) document.body.appendChild(track)
  else {
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
    el.appendChild(track)
  }

  const bar: OverlayBar = { axis, track, thumb, dragging: false }
  bindDrag(el, bar, root)
  return bar
}

function bindScrollTarget(el: HTMLElement, root: boolean, onScroll: () => void) {
  if (root) {
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }

  el.addEventListener('scroll', onScroll, { passive: true })
  return () => el.removeEventListener('scroll', onScroll)
}

function syncBars(el: HTMLElement, root: boolean) {
  const existing = instances.get(el)
  const needed: Axis[] = []
  if (canScroll(el, 'vertical')) needed.push('vertical')
  if (canScroll(el, 'horizontal')) needed.push('horizontal')

  if (needed.length === 0) {
    if (existing) detach(el)
    return
  }

  el.classList.add('overlay-scroll')
  attached.add(el)

  if (!existing) {
    const bars = needed.map((axis) => createBar(el, axis, root))
    const onScroll = () => {
      const instance = instances.get(el)
      if (!instance) return
      for (const bar of instance.bars) updateBar(el, bar)
      markVisible(instance)
    }
    const ro = new ResizeObserver(onScroll)
    ro.observe(el)
    if (root) ro.observe(document.body)

    const unbindScroll = bindScrollTarget(el, root, onScroll)
    const instance: ScrollInstance & { unbindScroll?: () => void } = {
      el,
      root,
      bars,
      onScroll,
      ro,
      unbindScroll,
    }
    instances.set(el, instance)
    requestAnimationFrame(() => {
      const current = instances.get(el)
      if (!current) return
      for (const bar of current.bars) updateBar(el, bar)
      markVisible(current)
    })
    return
  }

  for (const axis of needed) {
    if (!existing.bars.some((bar) => bar.axis === axis)) {
      existing.bars.push(createBar(el, axis, root))
    }
  }

  existing.bars = existing.bars.filter((bar) => {
    if (needed.includes(bar.axis)) return true
    bar.track.remove()
    return false
  })

  // 仅刷新几何信息，不重置可见状态，避免 DOM 变化导致滚动条常驻
  for (const bar of existing.bars) updateBar(el, bar)
}

function detach(el: HTMLElement) {
  const instance = instances.get(el) as (ScrollInstance & { unbindScroll?: () => void }) | undefined
  if (!instance) return
  instance.ro.disconnect()
  if (instance.unbindScroll) instance.unbindScroll()
  else el.removeEventListener('scroll', instance.onScroll)
  if (instance.hideTimer) clearTimeout(instance.hideTimer)
  for (const bar of instance.bars) bar.track.remove()
  instances.delete(el)
  attached.delete(el)
}

function refreshNested() {
  const root = getScrollRoot()
  const nodes = document.querySelectorAll('body *')
  for (const node of nodes) {
    if (!(node instanceof HTMLElement) || isScrollRoot(node) || node === root) continue
    if (canScroll(node, 'vertical') || canScroll(node, 'horizontal')) {
      syncBars(node, false)
    } else if (instances.has(node)) {
      detach(node)
    }
  }
}

/**
 * 初始化全站 overlay 滚动条，隐藏原生滚动条并在元素上方绘制自定义滑块。
 * @returns 卸载函数，用于断开监听并移除已创建的滚动条节点
 */
export function initOverlayScrollbars() {
  const refreshAll = () => {
    syncBars(getScrollRoot(), true)
    refreshNested()
  }

  let scheduled = false
  const scheduleRefresh = () => {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      refreshAll()
    })
  }

  refreshAll()
  requestAnimationFrame(refreshAll)
  window.addEventListener('load', scheduleRefresh, { passive: true })

  window.addEventListener('scroll', scheduleRefresh, { passive: true })
  window.addEventListener('resize', scheduleRefresh, { passive: true })

  const observer = new MutationObserver((mutations) => {
    // 滚动条自身的类名/样式变化不应触发刷新，否则会形成自我循环
    const relevant = mutations.some((mutation) => {
      const target = mutation.target
      return !(target instanceof Element && target.closest('.overlay-scrollbar'))
    })
    if (relevant) scheduleRefresh()
  })
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] })

  return () => {
    window.removeEventListener('load', scheduleRefresh)
    window.removeEventListener('scroll', scheduleRefresh)
    window.removeEventListener('resize', scheduleRefresh)
    observer.disconnect()
    for (const el of [...attached]) detach(el)
  }
}
