import { ref } from 'vue'

export type ConfirmOptions = {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  confirmColor?: string
}

type ConfirmState = {
  open: boolean
  title: string
  message: string
  confirmText: string
  cancelText: string
  confirmColor: string
}

type ConfirmResolver = (value: boolean) => void

const defaults = {
  title: '确认',
  confirmText: '确定',
  cancelText: '取消',
  confirmColor: 'primary',
} as const

const state = ref<ConfirmState>({
  open: false,
  title: defaults.title,
  message: '',
  confirmText: defaults.confirmText,
  cancelText: defaults.cancelText,
  confirmColor: defaults.confirmColor,
})

let resolver: ConfirmResolver | null = null

function settle(value: boolean) {
  state.value = { ...state.value, open: false }
  resolver?.(value)
  resolver = null
}

/**
 * 打开全局确认弹窗，等待用户选择。
 * @param options 标题、正文与按钮文案
 * @returns 用户点击确认时为 true，取消或关闭时为 false
 */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  if (resolver) settle(false)
  state.value = {
    open: true,
    title: options.title ?? defaults.title,
    message: options.message,
    confirmText: options.confirmText ?? defaults.confirmText,
    cancelText: options.cancelText ?? defaults.cancelText,
    confirmColor: options.confirmColor ?? defaults.confirmColor,
  }
  return new Promise((resolve) => {
    resolver = resolve
  })
}

/**
 * 供 ConfirmDialog 绑定的状态与关闭回调。
 */
export function useConfirmState() {
  return {
    state,
    resolve: settle,
  }
}
