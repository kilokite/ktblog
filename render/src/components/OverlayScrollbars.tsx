import { onCleanup, onMount } from 'solid-js'
import { initOverlayScrollbars } from '../lib/overlay-scrollbar'

export default function OverlayScrollbars() {
  onMount(() => {
    const destroy = initOverlayScrollbars()
    onCleanup(destroy)
  })

  return null
}
