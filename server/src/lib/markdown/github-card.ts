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

interface GithubRepo {
  full_name: string
  description: string | null
  html_url: string
  stargazers_count: number
  forks_count: number
  language: string | null
  owner: { avatar_url: string; login: string }
}

/**
 * 渲染 GitHub 仓库卡片 HTML。
 * 拉取成功时输出完整卡片；失败或 repo 非法时降级为外链。
 * @param repo `owner/name` 形式的仓库标识
 * @returns HTML 字符串
 */
export async function renderGithubCard(repo: string): Promise<string> {
  const trimmed = repo.trim()
  if (!/^[\w.-]+\/[\w.-]+$/.test(trimmed)) {
    return fallbackLink(trimmed || 'github')
  }

  const url = `https://github.com/${trimmed}`
  try {
    const res = await fetch(`https://api.github.com/repos/${trimmed}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ktblog',
      },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return fallbackLink(trimmed, url)

    const data = (await res.json()) as GithubRepo
    const desc = data.description
      ? `<p class="md-github-card__desc">${escapeHtml(data.description)}</p>`
      : ''
    const lang = data.language
      ? `<span class="md-github-card__lang">${escapeHtml(data.language)}</span>`
      : ''

    return `<a class="md-github-card" href="${escapeHtml(data.html_url)}" target="_blank" rel="noopener noreferrer">
  <div class="md-github-card__head">
    <img class="md-github-card__avatar" src="${escapeHtml(data.owner.avatar_url)}" alt="" width="40" height="40" loading="lazy" />
    <div class="md-github-card__meta">
      <strong class="md-github-card__name">${escapeHtml(data.full_name)}</strong>
      ${desc}
    </div>
  </div>
  <div class="md-github-card__stats">
    ${lang}
    <span class="md-github-card__stat">★ ${data.stargazers_count}</span>
    <span class="md-github-card__stat">⑂ ${data.forks_count}</span>
  </div>
</a>`
  } catch {
    return fallbackLink(trimmed, url)
  }
}

/**
 * @param label 展示文本
 * @param href 可选外链，缺省时按 label 拼 GitHub URL
 */
function fallbackLink(label: string, href?: string): string {
  const url = href ?? (label.includes('/') ? `https://github.com/${label}` : 'https://github.com')
  return `<a class="md-github-card md-github-card--fallback" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
}
