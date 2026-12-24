/**
 * 对 HTML 特殊字符做实体转义。
 * @param text 原始文本
 * @returns 可安全嵌入 HTML 的字符串
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export interface GithubCardInput {
  repo: string
  description?: string
  language?: string
  stars?: string
  forks?: string
  avatar?: string
}

interface GithubRepoMeta {
  description: string
  language: string
  stars: string
  forks: string
  avatar: string
}

const REPO_PATTERN = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/
const CACHE_TTL_MS = 30 * 60 * 1000
const FALLBACK_TTL_MS = 5 * 60 * 1000
const FETCH_TIMEOUT_MS = 3000
const MAX_CACHE_ENTRIES = 200

const repoCache = new Map<string, { data: GithubRepoMeta; expiresAt: number }>()

const STAR_SVG =
  '<svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true"><path d="M6.5 1.08333L8.17375 4.47417L11.9167 5.02125L9.20833 7.65917L9.8475 11.3858L6.5 9.62542L3.1525 11.3858L3.79167 7.65917L1.08333 5.02125L4.82625 4.47417L6.5 1.08333Z" fill="#F5B800" stroke="#F5B800" stroke-width="1.08333" stroke-linecap="round" stroke-linejoin="round"/></svg>'

const FORK_SVG =
  '<svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true"><path d="M8.125 9.75C8.125 10.6475 7.39746 11.375 6.5 11.375C5.60254 11.375 4.875 10.6475 4.875 9.75C4.875 8.85254 5.60254 8.125 6.5 8.125C7.39746 8.125 8.125 8.85254 8.125 9.75Z" stroke="currentColor" stroke-width="1.08333" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.875 3.25C4.875 4.14746 4.14746 4.875 3.25 4.875C2.35254 4.875 1.625 4.14746 1.625 3.25C1.625 2.35254 2.35254 1.625 3.25 1.625C4.14746 1.625 4.875 2.35254 4.875 3.25Z" stroke="currentColor" stroke-width="1.08333" stroke-linecap="round" stroke-linejoin="round"/><path d="M11.375 3.25C11.375 4.14746 10.6475 4.875 9.75 4.875C8.85254 4.875 8.125 4.14746 8.125 3.25C8.125 2.35254 8.85254 1.625 9.75 1.625C10.6475 1.625 11.375 2.35254 11.375 3.25Z" stroke="currentColor" stroke-width="1.08333" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.75 4.875V5.95833C9.75 6.28333 9.53333 6.5 9.20833 6.5H3.79167C3.46667 6.5 3.25 6.28333 3.25 5.95833V4.875" stroke="currentColor" stroke-width="1.08333" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.5 6.5V8.125" stroke="currentColor" stroke-width="1.08333" stroke-linecap="round" stroke-linejoin="round"/></svg>'

const ARROW_SVG =
  '<svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true"><path d="M3.79167 3.79167H9.20833V9.20833" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.79167 9.20833L9.20833 3.79167" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/></svg>'

/**
 * 校验仓库路径是否符合 `owner/name` 格式。
 * @param repo 仓库标识
 * @returns 是否为合法仓库路径
 */
export function isValidGithubRepo(repo: string): boolean {
  return REPO_PATTERN.test(repo)
}

/**
 * 将数字格式化为紧凑的计数文本（例如 1280 -> 1.3k）。
 * @param value 原始计数值
 * @returns 格式化后的计数字符串
 */
function formatCompactCount(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`
  }
  return String(value)
}

/**
 * 写入仓库元数据缓存，超过上限时淘汰最早条目。
 * @param repo 仓库路径
 * @param data 仓库元数据
 * @param ttlMs 有效期（毫秒）
 */
function setRepoCache(repo: string, data: GithubRepoMeta, ttlMs: number) {
  if (repoCache.size >= MAX_CACHE_ENTRIES && !repoCache.has(repo)) {
    const oldest = repoCache.keys().next().value
    if (oldest !== undefined) repoCache.delete(oldest)
  }
  repoCache.set(repo, { data, expiresAt: Date.now() + ttlMs })
}

/**
 * 拉取并缓存 GitHub 公开仓库元数据，失败或超时时返回降级信息。
 * @param repo 形如 `owner/name` 的仓库路径
 * @returns 仓库描述、主语言、星标/复刻数与作者头像
 */
async function fetchGithubRepoMeta(repo: string): Promise<GithubRepoMeta> {
  const now = Date.now()
  const cached = repoCache.get(repo)
  if (cached && cached.expiresAt > now) {
    return cached.data
  }

  const owner = repo.split('/')[0]
  const fallback: GithubRepoMeta = {
    description: '',
    language: '',
    stars: '',
    forks: '',
    avatar: `https://github.com/${owner}.png?size=88`,
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ktblog',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!res.ok) {
      setRepoCache(repo, fallback, FALLBACK_TTL_MS)
      return fallback
    }

    const json = (await res.json()) as {
      description?: string | null
      language?: string | null
      stargazers_count?: number
      forks_count?: number
      owner?: { avatar_url?: string }
    }

    const meta: GithubRepoMeta = {
      description: json.description ?? '',
      language: json.language ?? '',
      stars: typeof json.stargazers_count === 'number' ? formatCompactCount(json.stargazers_count) : '',
      forks: typeof json.forks_count === 'number' ? formatCompactCount(json.forks_count) : '',
      avatar: json.owner?.avatar_url
        ? `${json.owner.avatar_url}${json.owner.avatar_url.includes('?') ? '&' : '?'}s=88`
        : fallback.avatar,
    }
    setRepoCache(repo, meta, CACHE_TTL_MS)
    return meta
  } catch {
    setRepoCache(repo, fallback, FALLBACK_TTL_MS)
    return fallback
  }
}

/**
 * 渲染 GitHub 仓库卡片 HTML。
 * 支持通过参数手动覆写描述、语言、星标、复刻数或头像；缺省时自动拉取 GitHub API 并缓存。
 * 仓库标识非法时降级为外链。
 * @param input `owner/name` 字符串或包含覆写字段的配置对象
 * @returns HTML 字符串
 */
export async function renderGithubCard(input: string | GithubCardInput): Promise<string> {
  const opts: GithubCardInput = typeof input === 'string' ? { repo: input } : input
  const repo = opts.repo.trim()
  if (!isValidGithubRepo(repo)) {
    return fallbackLink(repo || 'github')
  }

  const needsFetch =
    !opts.description && !opts.language && !opts.stars && !opts.forks && !opts.avatar
  const remote = needsFetch ? await fetchGithubRepoMeta(repo) : null

  const owner = repo.split('/')[0]
  const avatar = opts.avatar?.trim() || remote?.avatar || `https://github.com/${owner}.png?size=88`
  const description = opts.description?.trim() ?? remote?.description ?? ''
  const language = opts.language?.trim() ?? remote?.language ?? ''
  const stars = opts.stars?.trim() ?? remote?.stars ?? ''
  const forks = opts.forks?.trim() ?? remote?.forks ?? ''

  const metaParts: string[] = []
  if (language) {
    metaParts.push(`<span class="md-github-lang">${escapeHtml(language)}</span>`)
  }
  if (stars) {
    metaParts.push(`<span class="md-github-stat">${STAR_SVG}<span>${escapeHtml(stars)}</span></span>`)
  }
  if (forks) {
    metaParts.push(`<span class="md-github-stat">${FORK_SVG}<span>${escapeHtml(forks)}</span></span>`)
  }

  const descHtml = description ? `<p class="md-github-desc">${escapeHtml(description)}</p>` : ''
  const metaHtml = metaParts.length ? `<div class="md-github-meta">${metaParts.join('')}</div>` : ''
  const href = `https://github.com/${repo}`

  return `<div class="md-github-card"><img class="md-github-avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(repo)}" width="44" height="44" loading="lazy" /><div class="md-github-info"><div class="md-github-repo">${escapeHtml(repo)}</div>${descHtml}${metaHtml}</div><a class="md-github-action" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"><span>访问</span>${ARROW_SVG}</a></div>`
}

/**
 * 构建降级外链 HTML。
 * @param label 展示文本
 * @param href 可选外链，缺省时按 label 拼 GitHub URL
 * @returns 降级外链 HTML
 */
function fallbackLink(label: string, href?: string): string {
  const url = href ?? (label.includes('/') ? `https://github.com/${label}` : 'https://github.com')
  return `<a class="md-github-card md-github-card--fallback" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
}
