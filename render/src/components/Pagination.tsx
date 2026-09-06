import { For, Show } from 'solid-js'
import { A } from '@solidjs/router'
import { ChevronLeft, ChevronRight } from 'lucide-solid'
import './Pagination.scss'

/**
 * 从查询串读取页码，非法或缺失时回退为 1。
 * @param search `location.search`（可带前导 `?`）
 */
export function pageFromSearch(search: string) {
  const raw = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('page')
  const page = Number(raw)
  return Number.isInteger(page) && page > 0 ? page : 1
}

/**
 * 生成分页链接。第 1 页不带查询，避免留下 `?page=1`。
 * @param pathname 当前路径
 * @param page 目标页（从 1 起）
 */
export function pageHref(pathname: string, page: number) {
  return page <= 1 ? pathname : `${pathname}?page=${page}`
}

/**
 * 生成页码序列，`0` 表示省略号。
 * @param current 当前页（从 1 起）
 * @param total 总页数
 */
export function pageItems(current: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const nearby = new Set<number>([1, total, current - 1, current, current + 1])
  if (current <= 3) {
    nearby.add(2)
    nearby.add(3)
    nearby.add(4)
  }
  if (current >= total - 2) {
    nearby.add(total - 3)
    nearby.add(total - 2)
    nearby.add(total - 1)
  }
  const nums = [...nearby].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
  const items: number[] = []
  for (const n of nums) {
    if (items.length && n - items[items.length - 1] > 1) items.push(0)
    items.push(n)
  }
  return items
}

/**
 * 文章列表与评论共用的分页。多于一页时才渲染。
 * 传入 hrefFor 时用路由链接（可分享）；否则用按钮回调。
 * @param props.page 当前页（从 1 起）
 * @param props.total 条目总数（评论为楼层数）
 * @param props.size 每页条数
 * @param props.hrefFor 页码对应的路径；有则渲染链接
 * @param props.onChange 无链接时的翻页回调
 * @param props.onNavigate 点击链接翻页后的附加动作（如滚回列表顶部）
 * @param props.variant `card` 为文章列表的独立白卡片；默认贴合所在容器
 */
export default function Pagination(props: {
  page: number
  total: number
  size: number
  hrefFor?: (page: number) => string
  onChange?: (page: number) => void
  onNavigate?: () => void
  variant?: 'card'
}) {
  const totalPages = () => Math.max(1, Math.ceil(props.total / props.size))
  const items = () => pageItems(props.page, totalPages())

  function go(page: number) {
    if (page < 1 || page > totalPages() || page === props.page) return
    props.onChange?.(page)
  }

  return (
    <Show when={props.total > props.size}>
      <nav
        class="pagination"
        classList={{ 'pagination--card': props.variant === 'card' }}
        aria-label="分页"
      >
        <Show
          when={props.hrefFor}
          fallback={
            <button
              type="button"
              class="pagination-nav"
              disabled={props.page <= 1}
              aria-label="上一页"
              onClick={() => go(props.page - 1)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
          }
        >
          {(hrefFor) => (
            <Show
              when={props.page > 1}
              fallback={
                <span class="pagination-nav is-disabled" aria-hidden="true">
                  <ChevronLeft size={16} />
                </span>
              }
            >
              <A
                class="pagination-nav"
                href={hrefFor()(props.page - 1)}
                aria-label="上一页"
                onClick={() => props.onNavigate?.()}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </A>
            </Show>
          )}
        </Show>

        <For each={items()}>
          {(item) => (
            <Show
              when={item !== 0}
              fallback={
                <span class="pagination-ellipsis" aria-hidden="true">
                  …
                </span>
              }
            >
              <Show
                when={props.hrefFor}
                fallback={
                  <button
                    type="button"
                    class="pagination-page"
                    classList={{ 'is-current': item === props.page }}
                    aria-current={item === props.page ? 'page' : undefined}
                    onClick={() => go(item)}
                  >
                    {item}
                  </button>
                }
              >
                {(hrefFor) => (
                  <A
                    class="pagination-page"
                    classList={{ 'is-current': item === props.page }}
                    href={hrefFor()(item)}
                    aria-current={item === props.page ? 'page' : undefined}
                    onClick={() => item !== props.page && props.onNavigate?.()}
                  >
                    {item}
                  </A>
                )}
              </Show>
            </Show>
          )}
        </For>

        <Show
          when={props.hrefFor}
          fallback={
            <button
              type="button"
              class="pagination-nav"
              disabled={props.page >= totalPages()}
              aria-label="下一页"
              onClick={() => go(props.page + 1)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          }
        >
          {(hrefFor) => (
            <Show
              when={props.page < totalPages()}
              fallback={
                <span class="pagination-nav is-disabled" aria-hidden="true">
                  <ChevronRight size={16} />
                </span>
              }
            >
              <A
                class="pagination-nav"
                href={hrefFor()(props.page + 1)}
                aria-label="下一页"
                onClick={() => props.onNavigate?.()}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </A>
            </Show>
          )}
        </Show>
      </nav>
    </Show>
  )
}
