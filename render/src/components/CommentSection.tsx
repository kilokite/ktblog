import {
  createEffect,
  createMemo,
  createResource,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
  Suspense,
  type Resource,
} from 'solid-js'
import { ExternalLink, MessageSquare, Send, X } from 'lucide-solid'
import { useApi } from '../lib/api'
import { gravatarUrl, hashEmailForGravatar } from '../lib/gravatar'
import { ensureWebsiteHref, fmtCommentTime } from '../lib/utils'
import Pagination from './Pagination'
import './Loading.scss'
import './CommentSection.scss'

type CommentItem = {
  id: string
  name: string
  emailHash: string | null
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

type CommentsPage = {
  comments: CommentItem[]
  total: number
  page: number
  size: number
}

const PROFILE_STORAGE_KEY = 'ktblog-comment-profile'

type FieldKey = 'content' | 'name' | 'email' | 'website'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 判断可选邮箱是否可提交。 */
function isValidEmail(value: string) {
  return EMAIL_RE.test(value)
}

/** 判断可选网站在补全协议后是否可提交。 */
function isValidWebsite(value: string) {
  try {
    const href = ensureWebsiteHref(value)
    const url = new URL(href)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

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

/** 按发表时间比较；相同时用 id 保证顺序稳定。 */
function compareCommentTime(a: CommentItem, b: CommentItem) {
  const diff = Date.parse(a.createdAt) - Date.parse(b.createdAt)
  return diff !== 0 ? diff : a.id.localeCompare(b.id)
}

/**
 * 将任意深度的评论关系整理为顶级评论加一层回复。
 * 楼层按时间倒序，楼中楼按时间正序。
 */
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

  const roots = comments
    .filter((comment) => !comment.parentId || !byId.has(comment.parentId))
    .sort((a, b) => -compareCommentTime(a, b))
  return roots.map((root) => ({
    root,
    replies: comments
      .filter((comment) => comment.id !== root.id && rootIdOf(comment) === root.id)
      .sort(compareCommentTime),
  }))
}

function CommentAvatar(props: { hash: string | null; size?: number }) {
  const [failed, setFailed] = createSignal(false)
  const size = () => props.size ?? 48
  const src = () => {
    if (failed()) return '/avatar.png'
    return gravatarUrl(props.hash, size()) ?? '/avatar.png'
  }

  createEffect(() => {
    props.hash
    setFailed(false)
  })

  return (
    <div
      class="comment-avatar"
      style={{ width: `${size()}px`, height: `${size()}px` }}
      aria-hidden="true"
    >
      <img
        src={src()}
        alt=""
        width={size()}
        height={size()}
        loading="lazy"
        referrerpolicy="no-referrer"
        onError={() => {
          if (!failed()) setFailed(true)
        }}
      />
    </div>
  )
}

function CommentName(props: { comment: CommentItem }) {
  return (
    <Show
      when={props.comment.website}
      fallback={<b>{props.comment.name}</b>}
    >
      {(url) => (
        <a href={url()} target="_blank" rel="nofollow noopener noreferrer">
          {props.comment.name}
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      )}
    </Show>
  )
}

function CommentRow(props: {
  comment: CommentItem
  reply?: boolean
  rootId?: string
  onReply: (comment: CommentItem) => void
}) {
  const replyToOther = () =>
    Boolean(
      props.reply &&
        props.comment.parent &&
        props.rootId &&
        props.comment.parent.id !== props.rootId,
    )

  return (
    <article classList={{ 'comment-row': true, 'comment-row--reply': props.reply }}>
      <CommentAvatar hash={props.comment.emailHash} size={props.reply ? 40 : 48} />
      <div class="comment-body">
        <div class="comment-line">
          <span class="comment-who">
            <CommentName comment={props.comment} />
            <Show when={replyToOther()}>
              <span class="comment-arrow" aria-hidden="true" />
              <span class="comment-target">{props.comment.parent!.name}</span>
            </Show>
          </span>
          <time datetime={props.comment.createdAt}>
            {fmtCommentTime(props.comment.createdAt)}
          </time>
          <button
            class="comment-reply"
            type="button"
            onClick={() => props.onReply(props.comment)}
          >
            回复
          </button>
        </div>
        <p>{props.comment.content}</p>
      </div>
    </article>
  )
}

/** 评论列表；必须在局部 Suspense 内挂载，避免 comments() 挂起文章页。 */
function CommentList(props: {
  comments: Resource<CommentsPage>
  onReply: (comment: CommentItem) => void
  onPage: (page: number) => void
}) {
  const page = () => props.comments()
  const threads = createMemo(() => createThreads(page()?.comments ?? []))

  return (
    <Show when={page()}>
      {(data) => (
        <>
          <Show when={threads().length}>
            <div class="comment-list">
              <For each={threads()}>
                {(thread) => (
                  <div class="comment-thread">
                    <CommentRow comment={thread.root} onReply={props.onReply} />
                    <Show when={thread.replies.length}>
                      <div class="comment-replies">
                        <For each={thread.replies}>
                          {(comment) => (
                            <CommentRow
                              comment={comment}
                              reply
                              rootId={thread.root.id}
                              onReply={props.onReply}
                            />
                          )}
                        </For>
                      </div>
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </Show>
          <Pagination
            page={data().page}
            total={data().total}
            size={data().size}
            onChange={props.onPage}
          />
        </>
      )}
    </Show>
  )
}

function CommentSkeleton() {
  return (
    <div class="comment-skeleton" aria-hidden="true">
      <For each={[0, 1, 2]}>
        {() => (
          <div class="comment-sk-row">
            <div class="sk comment-sk-avatar" />
            <div class="comment-sk-body">
              <div class="sk comment-sk-meta" />
              <div class="sk comment-sk-text" />
            </div>
          </div>
        )}
      </For>
    </div>
  )
}

export default function CommentSection(props: { postId: string }) {
  const api = useApi()
  const [name, setName] = createSignal('')
  const [email, setEmail] = createSignal('')
  const [website, setWebsite] = createSignal('')
  const [content, setContent] = createSignal('')
  const [replyTo, setReplyTo] = createSignal<CommentItem | null>(null)
  const [confirming, setConfirming] = createSignal(false)
  const [submitting, setSubmitting] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const [invalid, setInvalid] = createSignal<Partial<Record<FieldKey, boolean>>>({})
  const [previewHash, setPreviewHash] = createSignal<string | null>(null)
  const [previewShown, setPreviewShown] = createSignal(false)
  const [page, setPage] = createSignal(1)
  let formEl: HTMLFormElement | undefined
  let textareaEl: HTMLTextAreaElement | undefined
  let nameEl: HTMLInputElement | undefined
  let sectionEl: HTMLElement | undefined

  onMount(() => {
    const profile = loadProfile()
    if (profile.name) setName(profile.name)
    if (profile.email) setEmail(profile.email)
    if (profile.website) setWebsite(profile.website)
  })

  function clearInvalid(field: FieldKey) {
    setInvalid((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  createEffect(() => {
    const value = email().trim()
    if (!isValidEmail(value)) {
      setPreviewHash(null)
      setPreviewShown(false)
      return
    }
    let stale = false
    hashEmailForGravatar(value).then((hash) => {
      if (!stale) setPreviewHash(hash)
    })
    onCleanup(() => {
      stale = true
    })
  })

  createEffect(() => {
    const hash = previewHash()
    const src = gravatarUrl(hash, 37)
    if (!src) {
      setPreviewShown(false)
      return
    }
    let stale = false
    const image = new Image()
    image.onload = () => {
      if (!stale) setPreviewShown(true)
    }
    image.onerror = () => {
      if (!stale) setPreviewShown(false)
    }
    image.src = src
    onCleanup(() => {
      stale = true
    })
  })

  const [comments, { refetch }] = createResource(
    () => ({ postId: props.postId, page: page() }),
    async ({ postId, page }): Promise<CommentsPage> => {
      const res = await api.comments.$get({ query: { postId, page: String(page) } })
      if (!res.ok) return { comments: [], total: 0, page, size: 20 }
      return res.json()
    },
  )

  /** 切换评论页并滚回评论区顶部，避免停在上一页底部。 */
  function goPage(next: number) {
    setPage(next)
    sectionEl?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function beginReply(comment: CommentItem) {
    setReplyTo(comment)
    setMessage('')
    formEl?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    textareaEl?.focus({ preventScroll: true })
  }

  /**
   * 校验当前步骤的字段；失败时给对应输入框加上红色边框。
   * @returns 是否全部通过
   */
  function validate(): boolean {
    if (!confirming()) {
      const empty = !content().trim()
      setInvalid(empty ? { content: true } : {})
      return !empty
    }

    const next: Partial<Record<FieldKey, boolean>> = {}
    if (!content().trim()) next.content = true
    if (!name().trim()) next.name = true
    const trimmedEmail = email().trim()
    if (trimmedEmail && !isValidEmail(trimmedEmail)) next.email = true
    const trimmedWebsite = website().trim()
    if (trimmedWebsite && !isValidWebsite(trimmedWebsite)) next.website = true
    setInvalid(next)
    return Object.keys(next).length === 0
  }

  /**
   * 两步发送：第一次只展开身份栏，第二次才发表评论。
   * @param event 表单提交事件
   */
  function onSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (submitting()) return
    if (!validate()) return
    if (!confirming()) {
      setMessage('')
      setConfirming(true)
      requestAnimationFrame(() => nameEl?.focus())
      return
    }
    void publish()
  }

  /** 把当前表单发表为评论，成功后收起身份栏并复原发送按钮。 */
  async function publish() {
    setSubmitting(true)
    setMessage('')

    const trimmedEmail = email().trim()
    const href = ensureWebsiteHref(website())
    if (href) setWebsite(href)
    const parent = replyTo()
    const res = await api.comments.$post({
      json: {
        postId: props.postId,
        name: name().trim(),
        content: content().trim(),
        ...(trimmedEmail && { email: trimmedEmail }),
        ...(href && { website: href }),
        ...(parent && { parentId: parent.id }),
      },
    })

    if (res.ok) {
      const created = await res.json()
      if (typeof window !== 'undefined') {
        localStorage.setItem(
          PROFILE_STORAGE_KEY,
          JSON.stringify({ name: name(), email: email(), website: href || website() }),
        )
      }
      setContent('')
      setReplyTo(null)
      setConfirming(false)
      setInvalid({})
      if (created.status === 'APPROVED') {
        if (!parent && page() !== 1) setPage(1)
        else await refetch()
        setMessage('')
      } else {
        setMessage('已提交，审核通过后显示')
      }
    }
    setSubmitting(false)
  }

  return (
    <section class="comment-section" aria-labelledby="comment-title" ref={sectionEl}>
      <header class="comment-heading">
        <MessageSquare size={24} aria-hidden="true" />
        <h2 id="comment-title">评论</h2>
      </header>

      <form
        class="comment-form"
        classList={{ 'is-confirming': confirming() }}
        ref={formEl}
        novalidate
        onSubmit={onSubmit}
      >
        <Show when={replyTo()}>
          {(parent) => (
            <p class="comment-replying">
              回复 <b>{parent().name}</b>
              <button type="button" onClick={() => setReplyTo(null)} aria-label="取消回复">
                <X size={14} aria-hidden="true" />
              </button>
            </p>
          )}
        </Show>
        <textarea
          ref={textareaEl}
          classList={{ 'is-invalid': invalid().content }}
          maxlength={5000}
          rows={3}
          placeholder={replyTo() ? `回复 ${replyTo()!.name}` : '你所热爱的，就是你的生活'}
          value={content()}
          onInput={(event) => {
            setContent(event.currentTarget.value)
            clearInvalid('content')
          }}
        />
        <div class="comment-form-bar">
          <button
            class="comment-submit"
            type="submit"
            disabled={submitting()}
            aria-label={confirming() ? '确认发送' : '发送'}
          >
            <span class="comment-submit-icon">
              <Send size={19} aria-hidden="true" />
            </span>
            <span class="comment-submit-labels">
              <span class="comment-submit-track">
                <span>发送</span>
                <span>就这样</span>
              </span>
            </span>
          </button>
          <div
            class="comment-fields"
            classList={{ 'is-preview': previewShown() }}
            aria-hidden={!confirming()}
          >
            <input
              ref={nameEl}
              classList={{ 'is-invalid': invalid().name }}
              maxlength={64}
              placeholder="你的名字"
              aria-label="你的名字"
              autocomplete="nickname"
              tabindex={confirming() ? 0 : -1}
              value={name()}
              onInput={(event) => {
                setName(event.currentTarget.value)
                clearInvalid('name')
              }}
            />
            <div class="comment-field-slot" aria-hidden="true">
              <div class="comment-field-preview">
                <Show when={previewHash() && gravatarUrl(previewHash(), 37)}>
                  {(url) => (
                    <img src={url()} alt="" width={37} height={37} />
                  )}
                </Show>
              </div>
            </div>
            <input
              classList={{ 'is-invalid': invalid().email }}
              type="email"
              maxlength={128}
              placeholder="邮箱"
              aria-label="邮箱"
              autocomplete="email"
              tabindex={confirming() ? 0 : -1}
              value={email()}
              onInput={(event) => {
                setEmail(event.currentTarget.value)
                clearInvalid('email')
              }}
            />
            <input
              classList={{ 'is-invalid': invalid().website }}
              type="text"
              inputmode="url"
              maxlength={512}
              placeholder="网站/主页"
              aria-label="网站/主页"
              autocomplete="url"
              tabindex={confirming() ? 0 : -1}
              value={website()}
              onInput={(event) => {
                setWebsite(event.currentTarget.value)
                clearInvalid('website')
              }}
            />
          </div>
        </div>
        <Show when={message()}>
          <p class="comment-form-msg" role="status">{message()}</p>
        </Show>
      </form>

      <Suspense fallback={<CommentSkeleton />}>
        <CommentList comments={comments} onReply={beginReply} onPage={goPage} />
      </Suspense>
    </section>
  )
}
