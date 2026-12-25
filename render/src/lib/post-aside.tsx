import { createContext, createSignal, useContext, type Accessor, type JSX } from 'solid-js'

export interface PostAsideState {
  postId: string
  body?: HTMLElement
}

interface PostAsideContextValue {
  postAside: Accessor<PostAsideState | null>
  setPostAside: (next: PostAsideState | null) => void
}

const PostAsideContext = createContext<PostAsideContextValue>()

/**
 * 在持久化布局壳层与文章详情页之间共享当前文章的目录/点赞上下文。
 * 服务端与客户端首帧水合时初始均为 null，保证双端水合树一致。
 */
export function PostAsideProvider(props: { children: JSX.Element }) {
  const [postAside, setPostAside] = createSignal<PostAsideState | null>(null)
  return (
    <PostAsideContext.Provider value={{ postAside, setPostAside }}>
      {props.children}
    </PostAsideContext.Provider>
  )
}

export function usePostAside() {
  const ctx = useContext(PostAsideContext)
  if (!ctx) throw new Error('Missing PostAsideProvider')
  return ctx
}
