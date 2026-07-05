import { createResource, For, Show } from 'solid-js'
import { useApi } from '../../lib/api'
import './TagPoolCard.scss'

type PoolEntry = {
  name: string
  slug: string
  color: string | null
  postCount: number
}

/**
 * 侧边栏的分类/标签池卡片，混合展示分类与标签的名称及其已发布文章数量，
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
    return [...categories, ...tags]
      .filter((e) => e.postCount > 0)
      .sort((a, b) => b.postCount - a.postCount)
  })

  return (
    <Show when={(entries()?.length ?? 0) > 0}>
      <div class="tag-pool-card">
        <div class="tag-pool-list">
          <For each={entries()}>
            {(entry: PoolEntry) => (
              <span class="tag-pool-item" style={{ '--tag-c': entry.color || 'var(--accent)' }}>
                <span class="tag-pool-name">{entry.name}</span>
                <span class="tag-pool-count">{entry.postCount}</span>
              </span>
            )}
          </For>
        </div>
      </div>
    </Show>
  )
}
