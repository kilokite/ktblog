import { createResource, For, Show, Suspense } from 'solid-js'
import { A } from '@solidjs/router'
import { useApi } from '../../lib/api'
import './TagPoolCard.scss'

type PoolEntry = {
  name: string
  slug: string
  color: string | null
  postCount: number
  kind: 'category' | 'tag'
}

/**
 * 侧边栏的分类/标签池卡片，混合展示分类与标签的名称及其已发布文章数量，
 * 点击跳转到对应的分类/标签文章列表页；
 * 颜色使用各自配置的自定义颜色，未设置时回退主题色；
 * 数量为 0 的条目不显示；全部为空时整张卡片不渲染。
 */
export default function TagPoolCard() {
  const api = useApi()

  const [entries] = createResource(async () => {
    const [catRes, tagRes] = await Promise.all([
      api.categories.$get(),
      api.tags.$get(),
    ])
    const categories = catRes.ok ? await catRes.json() : []
    const tags = tagRes.ok ? await tagRes.json() : []
    return [
      ...categories.map((e) => ({ ...e, kind: 'category' as const })),
      ...tags.map((e) => ({ ...e, kind: 'tag' as const })),
    ]
      .filter((e) => e.postCount > 0)
      .sort((a, b) => b.postCount - a.postCount)
  })

  return (
    // 自带 Suspense 边界，避免数据加载挂起 App 顶层包裹页面过渡的 Suspense，
    // 否则每次路由切换都会打断 Transition 导致页面无法跳转
    <Suspense>
      <Show when={(entries()?.length ?? 0) > 0}>
        <div class="tag-pool-card">
          <div class="tag-pool-list">
            <For each={entries()}>
              {(entry: PoolEntry) => (
                <A
                  href={`/${entry.kind}/${entry.slug}`}
                  class="tag-pool-item"
                  style={{ '--tag-c': entry.color || 'var(--accent)' }}
                >
                  <span class="tag-pool-name">{entry.name}</span>
                  <span class="tag-pool-count">{entry.postCount}</span>
                </A>
              )}
            </For>
          </div>
        </div>
      </Show>
    </Suspense>
  )
}
