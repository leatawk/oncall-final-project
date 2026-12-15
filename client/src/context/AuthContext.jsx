// Who is logged in. The session itself lives in an httpOnly cookie set by Express; this
// context asks the API "who am I?" and keeps the answer.
//
// Closing OnCall logs you out. The cookie is a browser-session cookie, and on top of that
// each open OnCall tab carries a mark in sessionStorage (which the browser deletes with the
// tab). When OnCall opens in a tab without that mark, it asks the other open OnCall tabs
// whether one of them is logged in. If none answers, the old login is ended, so after
// closing every OnCall tab you have to log in or sign up again.
// Reloading a page, or opening a link in a new tab while OnCall is open, keeps you logged in.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authApi from '../api/auth.api.js'

const AuthContext = createContext(null)

const TAB_MARK = 'oncall-logged-in-tab'
const ASK_MS = 400

const tabMark = {
  has() {
    try { return sessionStorage.getItem(TAB_MARK) === '1' } catch { return false }
  },
  set() {
    try { sessionStorage.setItem(TAB_MARK, '1') } catch { /* storage unavailable: login lasts for this page only */ }
  },
  clear() {
    try { sessionStorage.removeItem(TAB_MARK) } catch { /* nothing to clear */ }
  },
}

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('oncall-auth') : null

// Is OnCall open and logged in in another tab of this browser?
function anotherTabIsLoggedIn() {
  if (!channel) return Promise.resolve(false)
  return new Promise((resolve) => {
    const onMessage = (event) => {
      if (event.data?.type !== 'here') return
      clearTimeout(timer)
      channel.removeEventListener('message', onMessage)
      resolve(true)
    }
    const timer = setTimeout(() => {
      channel.removeEventListener('message', onMessage)
      resolve(false)
    }, ASK_MS)
    channel.addEventListener('message', onMessage)
    channel.postMessage({ type: 'anyone' })
  })
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  // First visit in this tab: who am I, and should that login still count?
  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    ;(async () => {
      let me = null
      try {
        me = (await authApi.fetchMe(controller.signal)).user
      } catch (err) {
        // A cancelled check (component unmounted) must not mark the session as "checked"
        if (err.name === 'AbortError') return
      }
      if (me && !tabMark.has()) {
        if (await anotherTabIsLoggedIn()) {
          tabMark.set()
        } else {
          // Left over from before OnCall was closed: end it
          me = null
          await authApi.logout().catch(() => {})
        }
      }
      if (cancelled) return
      setUser(me)
      setReady(true)
    })()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [])

  // Keep open tabs in step: answer "anyone logged in?", and follow logins and logouts elsewhere
  useEffect(() => {
    if (!channel) return undefined
    const onMessage = (event) => {
      const type = event.data?.type
      if (type === 'anyone' && tabMark.has()) channel.postMessage({ type: 'here' })
      if (type === 'logout') {
        tabMark.clear()
        setUser(null)
      }
      if (type === 'login') {
        tabMark.set()
        authApi.fetchMe().then((d) => setUser(d.user)).catch(() => {})
      }
    }
    channel.addEventListener('message', onMessage)
    return () => channel.removeEventListener('message', onMessage)
  }, [])

  const startSession = useCallback((nextUser) => {
    tabMark.set()
    channel?.postMessage({ type: 'login' })
    setUser(nextUser)
    return nextUser
  }, [])

  const login = useCallback(async (email, password) => {
    const { user } = await authApi.login(email, password)
    return startSession(user)
  }, [startSession])

  const register = useCallback(async (data) => {
    const { user } = await authApi.register(data)
    return startSession(user)
  }, [startSession])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      tabMark.clear()
      channel?.postMessage({ type: 'logout' })
      setUser(null)
    }
  }, [])

  const value = useMemo(() => ({ user, ready, login, register, logout }), [user, ready, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
