import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { FIELD_LABEL, seedProfile } from '@/lib/data'
import { api, streamEvents, tokenStore } from '@/lib/api'

const Store = createContext(null)
export const useStore = () => useContext(Store)
export const fieldLabel = (k) => FIELD_LABEL[k] || k

const requestBadgeKey = (email) => `fluxone-super-admin-unseen-requests:${(email || 'default').trim().toLowerCase()}`

function loadRequestBadge(email) {
  const key = requestBadgeKey(email)
  const raw = localStorage.getItem(key)
  if (!raw) return { unseen: 0, pending: null }
  try {
    const saved = JSON.parse(raw)
    return {
      unseen: Number.isSafeInteger(saved.unseen) && saved.unseen > 0 ? saved.unseen : 0,
      pending: Number.isSafeInteger(saved.pending) && saved.pending >= 0 ? saved.pending : null,
    }
  } catch {
    localStorage.removeItem(key)
    return { unseen: 0, pending: null }
  }
}

function saveRequestBadge(email, unseen, pending) {
  localStorage.setItem(requestBadgeKey(email), JSON.stringify({ unseen, pending }))
}

export function StoreProvider({ children }) {
  const [authed, setAuthed] = useState(false)
  const [booting, setBooting] = useState(() => !!tokenStore.get())
  const [profile, setProfile] = useState(seedProfile)
  // Live counts pushed by the server; `requestsTick` bumps on every push so open lists refetch.
  const [counts, setCounts] = useState({ pending: 0 })
  const [requestsTick, setRequestsTick] = useState(0)
  const [unseenRequestCount, setUnseenRequestCount] = useState(0)
  const unseenRequestCountRef = useRef(0)
  const lastPendingCount = useRef(null)
  const requestsViewed = useRef(false)
  const [toasts, setToasts] = useState([])

  const toast = useCallback((kind, message) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, kind, message }])
    // Every toast clears itself. Errors stay a little longer so they can be read, but they do not stay until dismissed.
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 4500)
  }, [])
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  // Restore a session after a refresh.
  useEffect(() => {
    if (!tokenStore.get()) return
    api.get('/super-admin/auth/me').then((p) => { setProfile(p); setAuthed(true) }, () => tokenStore.clear()).finally(() => setBooting(false))
  }, [])
  useEffect(() => {
    const out = () => { setAuthed(false); toast('info', 'Your session has ended. Sign in again.') }
    window.addEventListener('fx:unauthorized', out)
    return () => window.removeEventListener('fx:unauthorized', out)
  }, [toast])

  useEffect(() => {
    if (!authed) {
      lastPendingCount.current = null
      requestsViewed.current = false
      unseenRequestCountRef.current = 0
      setUnseenRequestCount(0)
      return
    }
    const saved = loadRequestBadge(profile.email)
    lastPendingCount.current = saved.pending
    unseenRequestCountRef.current = saved.unseen
    setUnseenRequestCount(saved.unseen)
  }, [authed, profile.email])

  useEffect(() => {
    if (!authed) return
    const ctl = new AbortController()
    streamEvents('/super-admin/events', (ev, d) => {
      if (ev !== 'requests') return
      const previousPendingCount = lastPendingCount.current
      let unseen = unseenRequestCountRef.current
      if (previousPendingCount !== null && d.pending > previousPendingCount && !requestsViewed.current)
        unseen += d.pending - previousPendingCount
      lastPendingCount.current = d.pending
      unseenRequestCountRef.current = unseen
      setUnseenRequestCount(unseen)
      saveRequestBadge(profile.email, unseen, d.pending)
      setCounts(d)
      setRequestsTick((n) => n + 1)
    }, ctl.signal)
    return () => ctl.abort()
  }, [authed, profile.email])

  const setRequestsViewed = useCallback((viewed) => {
    requestsViewed.current = viewed
    if (viewed) {
      unseenRequestCountRef.current = 0
      setUnseenRequestCount(0)
      saveRequestBadge(profile.email, 0, lastPendingCount.current)
    }
  }, [profile.email])

  const value = useMemo(() => ({
    authed, booting, profile, requestsTick, unseenRequestCount, setRequestsViewed, toasts, toast, dismissToast,
    pendingCount: counts.pending,
    setCounts,
    login: async (email, password) => {
      const d = await api.post('/super-admin/auth/login', { email, password })
      tokenStore.set(d.token); setProfile(d.user); setAuthed(true)
    },
    logout: () => {
      api.post('/super-admin/auth/logout').catch(() => {})
      tokenStore.clear(); setAuthed(false)
    },
    // Email/password changes sign the user out on the server already.
    endSession: () => { tokenStore.clear(); setAuthed(false) },
    updateProfile: (p) => setProfile((x) => ({ ...x, ...p })),
  }), [authed, booting, profile, counts, requestsTick, unseenRequestCount, setRequestsViewed, toasts, toast, dismissToast])

  return <Store.Provider value={value}>{children}</Store.Provider>
}
