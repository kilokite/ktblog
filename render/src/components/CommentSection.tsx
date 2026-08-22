import {
  createMemo,
  createResource,
  createSignal,
  For,
  Show,
  Suspense,
  type JSX,
  type Resource,
} from 'solid-js'
import { MoveRight, Reply, X } from 'lucide-solid'
import { useApi } from '../lib/api'
import './CommentSection.scss'

type CommentItem = {
  id: string
  name: string
  website: string | null
  content: string
  status: 'PENDING' | 'APPROVED'
  postId: string
  parentId: string | null
  parent: { id: string; name: string } | null
  createdAt: string
}

type CommentThread = {
  root: CommentItem
  replies: CommentItem[]
}

const PROFILE_STORAGE_KEY = 'ktblog-comment-profile'

function loadProfile() {
  if (typeof window === 'undefined') return { name: '', email: '', website: '' }
  try {
    const value = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) ?? '{}')
    return {
      name: typeof value.name === 'string' ? value.name : '',
      email: typeof value.email === 'string' ? value.email : '',
      website: typeof value.website === 'string' ? value.website : '',
    }
  } catch {
    return { name: '', email: '', website: '' }
  }
}

/** 将任意深度的评论关系整理为顶级评论加一层回复。 */
function createThreads(comments: CommentItem[]): CommentThread[] {
  const byId = new Map(comments.map((comment) => [comment.id, comment]))
  const rootIdOf = (comment: CommentItem) => {
    let current = comment
    const visited = new Set<string>()
    while (current.parentId && byId.has(current.parentId) && !visited.has(current.id)) {
      visited.add(current.id)
      current = byId.get(current.parentId)!
    }
    return current.id
  }

  const roots = comments.filter(
    (comment) => !comment.parentId || !byId.has(comment.parentId),
  )
  return roots.map((root) => ({
    root,
    replies: comments.filter(
      (comment) => comment.id !== root.id && rootIdOf(comment) === root.id,
    ),
  }))
}

function avatarHue(name: string) {
  return [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360
}

/** 评论条数；必须在局部 Suspense 内挂载，避免 comments() 挂起文章页。 */
function CommentCount(props: { comments: Resource<CommentItem[]> }) {
  return <span>{props.comments()?.length ?? 0} 条</span>
}

/** 评论列表；必须在局部 Suspense 内挂载，避免 comments() 挂起文章页。 */
function CommentList(props: {
  comments: Resource<CommentItem[]>
  onReply: (comment: CommentItem) => void
}) {
  const threads = createMemo(() => createThreads(props.comments() ?? []))

  const commentBody = (comment: CommentItem, isReply = false): JSX.Element => (
    <article classList={{ comment: true, 'comment--reply': isReply }}>
      <div
        class="comment-avatar"
        style={{ '--avatar-hue': avatarHue(comment.name) }}
        aria-hidden="true"
      >
        {comment.name.charAt(0).toUpperCase()}
      </div>
      <div class="comment-main">
        <header class="comment-meta">
          <Show
            when={comment.website}
            fallback={<strong>{comment.name}</strong>}
          >
            {(url) => (
              <a href={url()} target="_blank" rel="nofollow noopener noreferrer">
                {comment.name}
              </a>
            )}
          </Show>
          <Show when={isReply && comment.parent}>
            {(parent) => (
              <>
                <MoveRight size={13} aria-label="回复" />
                <span>{parent().name}</span>
              </>
            )}
          </Show>
          <time datetime={comment.createdAt}>
            {new Date(comment.createdAt).toLocaleString('zh-CN')}
          </time>
        </header>
        <p class="comment-content">{comment.content}</p>
        <button class="comment-reply-button" type="button" onClick={() => props.onReply(comment)}>
          <Reply size={13} aria-hidden="true" />
          回复
        </button>
      </div>
    </article>
  )

  return (
    <Show when={threads().length} fallback={<p class="comment-empty">还没有评论，来坐沙发吧。</p>}>
      <div class="comment-list">
        <For each={threads()}>
          {(thread) => (
            <div class="comment-thread">
              {commentBody(thread.root)}
              <Show when={thread.replies.length}>
                <div class="comment-replies">
                  <For each={thread.replies}>
                    {(comment) => commentBody(comment, true)}
                  </For>
                </div>
              </Show>
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}

export default function CommentSection(props: { postId: string }) {
  const api = useApi()
  const profile = loadProfile()
  const [name, setName] = createSignal(profile.name)
  const [email, setEmail] = createSignal(profile.email)
  const [website, setWebsite] = createSignal(profile.website)
  const [content, setContent] = createSignal('')
  const [replyTo, setReplyTo] = createSignal<CommentItem | null>(null)
  const [submitting, setSubmitting] = createSignal(false)
  const [message, setMessage] = createSignal('')
  let formEl: HTMLFormElement | undefined
  let textareaEl: HTMLTextAreaElement | undefined

  const [comments, { refetch }] = createResource(
    () => props.postId,
    async (postId): Promise<CommentItem[]> => {
      const res = await api.comments.$get({ query: { postId } })
      if (!res.ok) return []
      return (await res.json()).comments as CommentItem[]
    },
  )

  function beginReply(comment: CommentItem) {
    setReplyTo(comment)
    setMessage('')
    formEl?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    textareaEl?.focus({ preventScroll: true })
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (submitting()) return
    setSubmitting(true)
    setMessage('')

    const trimmedEmail = email().trim()
    const trimmedWebsite = website().trim()
    const parent = replyTo()
    const res = await api.comments.$post({
      json: {
        postId: props.postId,
        name: name().trim(),
        content: content().trim(),
        ...(trimmedEmail && { email: trimmedEmail }),
        ...(trimmedWebsite && { website: trimmedWebsite }),
        ...(parent && { parentId: parent.id }),
      },
    })

    if (res.ok) {
      const created = await res.json()
      if (typeof window !== 'undefined') {
        localStorage.setItem(
          PROFILE_STORAGE_KEY,
          JSON.stringify({ name: name(), email: email(), website: website() }),
        )
      }
      setContent('')
      setReplyTo(null)
      if (created.status === 'APPROVED') {
        await refetch()
        setMessage('评论已发布')
      } else {
        setMessage('评论已提交，审核通过后显示')
      }
    } else {
      setMessage('提交失败，请检查填写内容后重试')
    }
    setSubmitting(false)
  }

  return (
    <section class="comment-section" aria-labelledby="comment-title">
      <div class="comment-heading">
        <h2 id="comment-title">评论</h2>
        <Suspense>
          <CommentCount comments={comments} />
        </Suspense>
      </div>

      <form class="comment-composer" ref={formEl} onSubmit={submit}>
        <Show when={replyTo()}>
          {(parent) => (
            <div class="composer-reply">
              <Reply size={13} aria-hidden="true" />
              <span>
                回复 <strong>{parent().name}</strong>
              </span>
              <button
                type="button"
                aria-label="取消回复"
                onClick={() => setReplyTo(null)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </Show>
        <textarea
          ref={textareaEl}
          required
          maxlength={5000}
          rows={3}
          placeholder={replyTo() ? `回复 ${replyTo()!.name}…` : '说点什么…'}
          value={content()}
          onInput={(event) => setContent(event.currentTarget.value)}
        />
        <div class="composer-footer">
          <div class="composer-fields">
            <input
              required
              maxlength={64}
              placeholder="昵称"
              autocomplete="nickname"
              value={name()}
              onInput={(event) => setName(event.currentTarget.value)}
            />
            <input
              type="email"
              maxlength={128}
              placeholder="邮箱（可选）"
              autocomplete="email"
              value={email()}
              onInput={(event) => setEmail(event.currentTarget.value)}
            />
            <input
              type="url"
              maxlength={512}
              placeholder="网站（可选）"
              autocomplete="url"
              value={website()}
              onInput={(event) => setWebsite(event.currentTarget.value)}
            />
          </div>
          <button type="submit" disabled={submitting()}>
            {submitting() ? '发送中…' : '发送'}
          </button>
        </div>
        <Show when={message()}>
          <p class="composer-message" role="status">{message()}</p>
        </Show>
      </form>

      <Suspense fallback={<p class="comment-empty">正在加载评论…</p>}>
        <CommentList comments={comments} onReply={beginReply} />
      </Suspense>
    </section>
  )
}
