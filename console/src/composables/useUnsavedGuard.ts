import { onMounted, onUnmounted, type Ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { confirmDialog } from './useConfirm'

/**
 * 在存在未保存改动时拦截路由跳转与浏览器关闭/刷新。
 * @param dirty 是否存在未保存改动的响应式标记
 * @param message 路由离开弹窗中的提示文字
 */
export function useUnsavedGuard(
  dirty: Ref<boolean>,
  message = '当前页面有尚未保存的修改，确定要离开吗？',
) {
  function onBeforeUnload(e: BeforeUnloadEvent) {
    if (!dirty.value) return
    e.preventDefault()
    e.returnValue = ''
  }

  onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
  onUnmounted(() => window.removeEventListener('beforeunload', onBeforeUnload))

  onBeforeRouteLeave(async () => {
    if (!dirty.value) return true
    return await confirmDialog({
      title: '放弃未保存的修改？',
      message,
      confirmText: '离开页面',
      cancelText: '继续编辑',
      confirmColor: 'warning',
    })
  })
}
