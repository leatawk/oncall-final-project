// Live updates while logged in: one events stream per tab (GET /api/events, Server-Sent
// Events). Pages subscribe to "message", "read" and "request" events. The unread-messages
// count for the top bar lives here. If the stream is down, the count is refreshed every
// 20 seconds instead, and pages that show conversations also refresh on a timer.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext.jsx'
import { fetchUnreadCount } from '../api/chat.api.js'

const RealtimeContext = createContext(null)
const EVENTS = ['message', 'read', 'request']

export function RealtimeProvider({ children }) {
  const { user } = useAuth()
  const [unread, setUnread] = useState(0)
  const [connected, setConnected] = useState(false)
  const listeners = useRef(new Map(EVENTS.map((e) => [e, new Set()])))
  const canChat = user && (user.role === 'customer' || user.role === 'provider')

  const refreshUnread = useCallback(() => {
    if (!canChat) return
    fetchUnreadCount().then((d) => setUnread(d.unread)).catch(() => {})
  }, [canChat])

  useEffect(() => {
    if (!user) {
      setUnread(0)
      setConnected(false)
      return undefined
    }
    refreshUnread()
    if (typeof EventSource === 'undefined') return undefined
    const source = new EventSource('/api/events', { withCredentials: true })
    source.onopen = () => setConnected(true)
    source.onerror = () => setConnected(false) // the browser retries by itself
    const handlers = EVENTS.map((type) => {
      const handler = (e) => {
        let data
        try { data = JSON.parse(e.data) } catch { return }
        if (type === 'message' && data.message?.senderId !== user.id) refreshUnread()
        if (type === 'read' && data.readerId === user.id) refreshUnread()
        listeners.current.get(type).forEach((fn) => fn(data))
      }
      source.addEventListener(type, handler)
      return [type, handler]
    })
    return () => {
      handlers.forEach(([type, handler]) => source.removeEventListener(type, handler))
      source.close()
      setConnected(false)
    }
  }, [user, refreshUnread])

  // Safety net when the live stream is not connected
  useEffect(() => {
    if (!canChat || connected) return undefined
    const timer = setInterval(refreshUnread, 20000)
    return () => clearInterval(timer)
  }, [canChat, connected, refreshUnread])

  const subscribe = useCallback((type, fn) => {
    listeners.current.get(type).add(fn)
    return () => listeners.current.get(type).delete(fn)
  }, [])

  const value = useMemo(() => ({ unread, refreshUnread, subscribe, connected }), [unread, refreshUnread, subscribe, connected])
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRealtime() {
  return useContext(RealtimeContext) ?? { unread: 0, refreshUnread: () => {}, subscribe: () => () => {}, connected: false }
}

// Run `fn` whenever an event of this type arrives (and stop when the component leaves)
// eslint-disable-next-line react-refresh/only-export-components
export function useRealtimeEvent(type, fn) {
  const { subscribe } = useRealtime()
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => subscribe(type, (data) => ref.current(data)), [subscribe, type])
}
