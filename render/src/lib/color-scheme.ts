export const COLOR_SCHEME_KEY = 'ktblog-color-scheme'

export type ColorScheme = 'light' | 'dark'

/** 系统当前偏好的亮/暗色 */
export function getSystemScheme(): ColorScheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** 读取用户手动保存的配色；未设置时返回 null */
export function readStoredScheme(): ColorScheme | null {
  try {
    const value = localStorage.getItem(COLOR_SCHEME_KEY)
    return value === 'dark' || value === 'light' ? value : null
  } catch {
    return null
  }
}

/** 已保存偏好优先，否则跟随系统 */
export function resolveScheme(): ColorScheme {
  return readStoredScheme() ?? getSystemScheme()
}

let themeSwitchTimer: ReturnType<typeof setTimeout> | undefined

/**
 * 把配色写到 document，驱动 `[data-theme]` 与 `color-scheme`。
 * @param scheme 要应用的亮/暗色
 * @param options.animate 为 true 时给 html 加上短暂的颜色过渡 class
 */
export function applyScheme(scheme: ColorScheme, options?: { animate?: boolean }) {
  const root = document.documentElement
  if (
    options?.animate &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    root.classList.add('theme-switching')
    clearTimeout(themeSwitchTimer)
    themeSwitchTimer = setTimeout(() => {
      root.classList.remove('theme-switching')
      themeSwitchTimer = undefined
    }, 240)
  }
  root.dataset.theme = scheme
  root.style.colorScheme = scheme
}

/**
 * 在亮暗之间切换并写入 localStorage。
 * @returns 切换后的配色
 */
export function toggleScheme(): ColorScheme {
  const next: ColorScheme = resolveScheme() === 'dark' ? 'light' : 'dark'
  try {
    localStorage.setItem(COLOR_SCHEME_KEY, next)
  } catch {
    // 隐私模式等无法写入时仍立即切换，刷新后会回退到系统偏好
  }
  applyScheme(next, { animate: true })
  return next
}

/**
 * 同步当前配色，并在未手动设置时跟随系统变化。
 * 不放进组件树，避免水合键错位。
 */
export function initColorScheme() {
  applyScheme(resolveScheme())

  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const onSystemChange = (event: MediaQueryListEvent) => {
    if (readStoredScheme()) return
    applyScheme(event.matches ? 'dark' : 'light')
  }
  media.addEventListener('change', onSystemChange)

  const onStorage = (event: StorageEvent) => {
    if (event.key !== COLOR_SCHEME_KEY) return
    applyScheme(resolveScheme())
  }
  window.addEventListener('storage', onStorage)
}
