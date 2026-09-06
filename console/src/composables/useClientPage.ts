import { computed, ref, watch, type Ref } from 'vue'

export const LIST_PAGE_SIZE = 20

/**
 * 对已加载的完整列表做前端分页，当前页可写回以便拖拽排序。
 * @param source 完整数据
 * @param pageSize 每页条数
 * @returns 页码、总页数与当前页切片
 */
export function useClientPage<T>(source: Ref<T[]>, pageSize = LIST_PAGE_SIZE) {
  const page = ref(1)
  const totalPages = computed(() => Math.max(1, Math.ceil(source.value.length / pageSize)))
  const paged = computed({
    get: () => {
      const start = (page.value - 1) * pageSize
      return source.value.slice(start, start + pageSize)
    },
    set: (next: T[]) => {
      const start = (page.value - 1) * pageSize
      const count = Math.min(pageSize, source.value.length - start)
      source.value = [
        ...source.value.slice(0, start),
        ...next,
        ...source.value.slice(start + count),
      ]
    },
  })

  watch(totalPages, (length) => {
    if (page.value > length) page.value = length
  })

  return { page, pageSize, totalPages, paged }
}
