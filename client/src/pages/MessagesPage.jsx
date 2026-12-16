// Conversations between customers and businesses. Desktop: the list and the open
// conversation side by side. Phones: the list, then the conversation full screen.
// New messages and read receipts arrive live; without the live stream, the page
// checks every 15 seconds instead.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Send, MessageCircle, Loader2, CheckCheck, Check, FileText, Bot } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useRealtime, useRealtimeEvent } from '../context/RealtimeContext.jsx'
import { fetchConversations, fetchConversation, sendMessage, markConversationRead } from '../api/chat.api.js'
import BusinessLogo from '../components/ui/BusinessLogo.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'

const POLL_MS = 15000

// A reference for each message being sent; kept until the send succeeds, so a retry reuses it
function newClientRef() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  const b = window.crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// "14:05" today, "Mon" this week, "12 Dec" before that
function shortTime(iso) {
  const d = new Date(iso)
  const now = new Date()
  const tz = { timeZone: 'Asia/Beirut' }
  const sameDay = d.toLocaleDateString('en-GB', tz) === now.toLocaleDateString('en-GB', tz)
  if (sameDay) return d.toLocaleTimeString('en-GB', { ...tz, hour: '2-digit', minute: '2-digit' })
  if (now - d < 6 * 86400000) return d.toLocaleDateString('en-GB', { ...tz, weekday: 'short' })
  return d.toLocaleDateString('en-GB', { ...tz, day: 'numeric', month: 'short' })
}
const dayLabel = (iso) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Beirut', weekday: 'long', day: 'numeric', month: 'long' })
const clockTime = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Beirut', hour: '2-digit', minute: '2-digit' })

function PartyPicture({ other, size = 'md' }) {
  return other.kind === 'business' ? <BusinessLogo name={other.name} url={other.logoUrl} size={size} /> : <Avatar name={other.name} size={size} />
}

function ConversationList({ conversations, activeId }) {
  return (
    <ul className="convo-list">
      {conversations.map((c) => (
        <li key={c.id}>
          <Link to={`/messages/${c.id}`} className={`convo-item ${c.id === activeId ? 'is-active' : ''} ${c.unread ? 'is-unread' : ''}`}
            aria-current={c.id === activeId ? 'page' : undefined}>
            <PartyPicture other={c.other} />
            <span className="convo-text">
              <span className="convo-top">
                <strong className="convo-name">{c.other.name}</strong>
                {c.lastMessage && <time className="convo-time" dateTime={c.lastMessage.createdAt}>{shortTime(c.lastMessage.createdAt)}</time>}
              </span>
              {c.requestTitle && <span className="convo-about">{c.requestTitle}</span>}
              <span className="convo-bottom">
                <span className="convo-last">
                  {c.lastMessage ? `${c.lastMessage.automated ? 'Automatic reply: ' : c.lastMessage.mine ? 'You: ' : ''}${c.lastMessage.body}` : 'No messages yet'}
                </span>
                {c.unread > 0 && <span className="badge-count" aria-label={`${c.unread} unread`}>{c.unread}</span>}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Thread({ id, me, onActivity }) {
  const [state, setState] = useState({ conversation: null, messages: [], hasMore: false, error: null, loading: true })
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(null)
  const [olderBusy, setOlderBusy] = useState(false)
  const scroller = useRef(null)
  const stickToBottom = useRef(true)
  const keepOffset = useRef(null)
  const { connected } = useRealtime()
  const textarea = useRef(null)
  const pendingRef = useRef(null) // reference of the message being sent (see newClientRef)

  const lastId = state.messages.at(-1)?.id

  const load = useCallback(async (signal) => {
    try {
      const res = await fetchConversation(id, null, signal)
      setState((s) => {
        // Keep older pages already loaded; replace the newest page
        const older = s.conversation?.id === res.conversation.id ? s.messages.filter((m) => m.id < (res.messages[0]?.id ?? Infinity)) : []
        return { conversation: res.conversation, messages: [...older, ...res.messages], hasMore: older.length ? s.hasMore : res.hasMore, error: null, loading: false }
      })
    } catch (err) {
      if (err.name !== 'AbortError') setState((s) => ({ ...s, error: err, loading: false }))
    }
  }, [id])

  useEffect(() => {
    const ctrl = new AbortController()
    stickToBottom.current = true
    setState({ conversation: null, messages: [], hasMore: false, error: null, loading: true })
    setDraft('')
    pendingRef.current = null
    load(ctrl.signal)
    return () => ctrl.abort()
  }, [id, load])

  // Fallback when the live stream is down
  useEffect(() => {
    if (connected) return undefined
    const t = setInterval(() => load(), POLL_MS)
    return () => clearInterval(t)
  }, [connected, load])

  // Tell the server what has been read, whenever a newer message from the other side is on screen
  useEffect(() => {
    const last = state.messages.at(-1)
    if (!last || document.visibilityState === 'hidden') return
    markConversationRead(id, last.id).then(onActivity).catch(() => {})
  }, [id, lastId]) // eslint-disable-line react-hooks/exhaustive-deps

  useRealtimeEvent('message', (e) => {
    if (e.conversationId !== Number(id)) return
    setState((s) => (s.messages.some((m) => m.id === e.message.id) ? s : { ...s, messages: [...s.messages, e.message] }))
  })
  useRealtimeEvent('read', (e) => {
    if (e.conversationId !== Number(id) || e.readerId === me) return
    setState((s) => (s.conversation ? { ...s, conversation: { ...s.conversation, otherLastReadMessageId: e.lastReadMessageId } } : s))
  })

  // Scroll: stay at the bottom for new messages; keep the position when older ones are added on top
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    if (keepOffset.current !== null) {
      el.scrollTop = el.scrollHeight - keepOffset.current
      keepOffset.current = null
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [state.messages])

  async function loadOlder() {
    setOlderBusy(true)
    try {
      const res = await fetchConversation(id, state.messages[0].id)
      keepOffset.current = scroller.current.scrollHeight - scroller.current.scrollTop
      setState((s) => ({ ...s, messages: [...res.messages, ...s.messages], hasMore: res.hasMore }))
    } catch (err) {
      setSendError(err)
    } finally {
      setOlderBusy(false)
    }
  }

  async function send(e) {
    e?.preventDefault()
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    setSendError(null)
    pendingRef.current ??= newClientRef()
    try {
      const { message, autoReply } = await sendMessage(id, body, pendingRef.current)
      pendingRef.current = null
      stickToBottom.current = true
      setState((s) => {
        const add = [message, autoReply].filter((m) => m && !s.messages.some((x) => x.id === m.id))
        return add.length ? { ...s, messages: [...s.messages, ...add] } : s
      })
      setDraft('')
      onActivity()
    } catch (err) {
      setSendError(err)
    } finally {
      setSending(false)
      textarea.current?.focus()
    }
  }

  const c = state.conversation
  if (state.loading && !c) return <div className="thread"><Loading label="Loading conversation" /></div>
  if (state.error && !c) return <div className="thread thread-padded"><ErrorMessage error={state.error} onRetry={() => load()} /></div>
  if (!c) return null

  const theirRead = c.otherLastReadMessageId ?? 0
  const lastMine = [...state.messages].reverse().find((m) => m.senderId === me && !m.automated)
  let lastDay = null

  return (
    <div className="thread">
      <header className="thread-head">
        <Link to="/messages" className="thread-back" aria-label="All conversations"><ArrowLeft size={22} aria-hidden="true" /></Link>
        <PartyPicture other={c.other} size="md" />
        <div className="thread-who">
          <h2>
            {c.other.kind === 'business' ? <Link to={`/providers/${c.other.id}`}>{c.other.name}</Link> : c.other.name}
            {c.other.isSample && <> <SampleBadge /></>}
          </h2>
          {c.requestId && (
            <Link to={c.other.kind === 'business' ? `/requests/${c.requestId}` : `/provider/requests/${c.requestId}`} className="thread-about">
              <FileText size={14} aria-hidden="true" /> {c.requestTitle ?? 'About a request'}
            </Link>
          )}
        </div>
      </header>

      <div className="thread-scroll" ref={scroller} onScroll={(e) => {
        const el = e.currentTarget
        stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
      }}>
        {state.hasMore && (
          <button type="button" className="button button-ghost button-small thread-older" onClick={loadOlder} disabled={olderBusy}>
            {olderBusy && <Loader2 size={16} className="spin" aria-hidden="true" />} Show earlier messages
          </button>
        )}
        {state.messages.length === 0 && (
          <p className="thread-empty">
            {c.other.kind === 'business'
              ? `Ask ${c.other.name} about prices, timing or anything else before you book.`
              : `Write to ${c.other.name} about their request.`}
          </p>
        )}
        <ol className="bubbles" aria-live="polite" aria-label="Messages">
          {state.messages.map((m) => {
            const mine = m.senderId === me
            const day = dayLabel(m.createdAt)
            const showDay = day !== lastDay
            lastDay = day
            return (
              <li key={m.id} className="bubble-row-wrap">
                {showDay && <p className="bubble-day"><span>{day}</span></p>}
                <div className={`bubble-row ${mine ? 'is-mine' : 'is-theirs'} ${m.automated ? 'is-auto' : ''}`}>
                  <div className="bubble">
                    {m.automated && (
                      <p className="bubble-auto-label">
                        <Bot size={15} aria-hidden="true" /> {mine ? 'Automatic reply, sent for you' : 'Automatic reply'}
                      </p>
                    )}
                    <p className="bubble-text">{m.body}</p>
                    <span className="bubble-meta">
                      <time dateTime={m.createdAt}>{clockTime(m.createdAt)}</time>
                      {mine && m.id === lastMine?.id && (
                        m.id <= theirRead
                          ? <span className="bubble-read"><CheckCheck size={15} aria-hidden="true" /> Read</span>
                          : <span><Check size={15} aria-hidden="true" /> Sent</span>
                      )}
                    </span>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      <form className="composer" onSubmit={send}>
        <label htmlFor="composer-input" className="visually-hidden">Message to {c.other.name}</label>
        <textarea
          id="composer-input"
          ref={textarea}
          rows={1}
          maxLength={4000}
          value={draft}
          placeholder="Write a message"
          onChange={(e) => {
            setDraft(e.target.value)
            pendingRef.current = null // a changed message is a new message
            e.target.style.height = 'auto'
            e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e)
          }}
        />
        <button type="submit" className="button button-primary composer-send" disabled={sending || !draft.trim()}>
          {sending ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
          <span className="composer-send-label">Send</span>
        </button>
      </form>
      {sendError && <div className="thread-padded"><ErrorMessage error={sendError} /></div>}
    </div>
  )
}

export default function MessagesPage() {
  const { id } = useParams()
  const activeId = id ? Number(id) : null
  const { user } = useAuth()
  const { connected, refreshUnread } = useRealtime()
  const navigate = useNavigate()
  const [list, setList] = useState({ conversations: null, error: null })

  const loadList = useCallback(async () => {
    try {
      const res = await fetchConversations()
      setList({ conversations: res.conversations, error: null })
    } catch (err) {
      setList((l) => ({ ...l, error: err }))
    }
  }, [])

  useEffect(() => { loadList() }, [loadList])
  useEffect(() => {
    if (connected) return undefined
    const t = setInterval(loadList, POLL_MS)
    return () => clearInterval(t)
  }, [connected, loadList])
  useRealtimeEvent('message', loadList)
  useRealtimeEvent('read', loadList)

  // A bad id in the address: back to the list
  useEffect(() => {
    if (id && !/^\d+$/.test(id)) navigate('/messages', { replace: true })
  }, [id, navigate])

  const onActivity = useCallback(() => {
    loadList()
    refreshUnread()
  }, [loadList, refreshUnread])

  const convos = list.conversations
  return (
    <main className={`page page-messages ${activeId ? 'has-thread' : ''}`}>
      <div className="container messages-container">
        <h1 className="page-title messages-title">Messages</h1>
        <div className="messages-layout">
          <section className="messages-list" aria-label="Conversations">
            <ErrorMessage error={list.error} onRetry={loadList} />
            {!convos && !list.error && <Loading label="Loading conversations" />}
            {convos && convos.length === 0 && (
              <EmptyState icon={MessageCircle} title="No conversations yet">
                {user.role === 'customer'
                  ? <>Open a business's profile and choose <strong>Message</strong> to ask a question before booking.</>
                  : <>When a customer writes to your business, or you message a customer about a request, the conversation appears here.</>}
              </EmptyState>
            )}
            {convos && convos.length > 0 && <ConversationList conversations={convos} activeId={activeId} />}
          </section>
          <section className="messages-thread" aria-label="Conversation">
            {activeId ? (
              <Thread key={activeId} id={activeId} me={user.id} onActivity={onActivity} />
            ) : (
              <div className="thread thread-placeholder">
                <MessageCircle size={40} aria-hidden="true" />
                <p>Choose a conversation to read it.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
