import { createEffect, createSignal, For, on, Show } from 'solid-js'
import { AudioLines, Pause, Play, SkipBack, SkipForward } from 'lucide-solid'
import { useSiteConfig } from '../../lib/site-config'
import './NowPlayingCard.scss'

/**
 * 侧边栏音乐卡片。配置了歌单时是一个可播放/切歌的迷你播放器：
 * 显示当前歌曲的封面与歌名，支持播放/暂停与上一首/下一首，
 * 一首播完自动切下一首；歌单为空时退化为静态展示。
 */
export default function NowPlayingCard() {
  const siteConfig = useSiteConfig()
  const playlist = () => siteConfig().renderUi.sidebar.playlist
  const [index, setIndex] = createSignal(0)
  const [playing, setPlaying] = createSignal(false)
  let audioEl: HTMLAudioElement | undefined

  const track = () => playlist()[index()]
  const cover = () => track()?.coverUrl || siteConfig().avatarUrl

  // 封面图层栈：切换封面时把新图叠在旧图上淡入，动画结束后丢弃旧图
  const [coverLayers, setCoverLayers] = createSignal([{ src: cover(), id: 0 }])
  let nextLayerId = 1
  createEffect(on(cover, (src, prev) => {
    if (src === prev) return
    setCoverLayers((layers) => [...layers.slice(-1), { src, id: nextLayerId++ }])
  }, { defer: true }))

  function play() {
    audioEl?.play().catch(() => setPlaying(false))
  }

  function toggle() {
    if (!audioEl) return
    if (playing()) audioEl.pause()
    else play()
  }

  /** 切到相对当前 delta 位置的歌曲，正在播放时切换后继续播放 */
  function skip(delta: number, autoplay = playing()) {
    const len = playlist().length
    if (len < 1) return
    setIndex(((index() + delta) % len + len) % len)
    if (autoplay) play()
  }

  return (
    <div class="now-playing-card" classList={{ 'is-playing': playing() }}>
      <For each={coverLayers()}>
        {(layer, i) => (
          <img
            class="now-playing-bg"
            classList={{ 'np-bg-enter': i() > 0 }}
            src={layer.src}
            alt=""
            onAnimationEnd={() => setCoverLayers((layers) => layers.slice(-1))}
          />
        )}
      </For>
      <div class="now-playing-shade" />
      <Show when={track()}>
        <audio
          ref={audioEl}
          src={track()!.audioUrl}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => skip(1, true)}
        />
        <div class="now-playing-info">
          <span class="now-playing-title">{track()!.title}</span>
        </div>
      </Show>
      <div class="now-playing-controls">
        <Show
          when={track()}
          fallback={<AudioLines size={16} aria-hidden="true" />}
        >
          <Show when={playlist().length > 1}>
            <button class="np-btn" aria-label="上一首" onClick={() => skip(-1)}>
              <SkipBack size={14} fill="currentColor" aria-hidden="true" />
            </button>
          </Show>
          <button class="np-btn np-btn-main" aria-label={playing() ? '暂停' : '播放'} onClick={toggle}>
            <Show
              when={playing()}
              fallback={<Play size={14} fill="currentColor" aria-hidden="true" />}
            >
              <Pause size={14} fill="currentColor" aria-hidden="true" />
            </Show>
          </button>
          <Show when={playlist().length > 1}>
            <button class="np-btn" aria-label="下一首" onClick={() => skip(1)}>
              <SkipForward size={14} fill="currentColor" aria-hidden="true" />
            </button>
          </Show>
        </Show>
      </div>
    </div>
  )
}
