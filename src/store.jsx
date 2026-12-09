import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { FIELD_LABEL, seedProfile } from '@/lib/data'
import { api, streamEvents, tokenStore } from '@/lib/api'

const Store = createContext(null)
export const useStore = () => useContext(Store)
export const fieldLabel = (k) => FIELD_LABEL[k] || k

export function StoreProvider({ children }) {
  const [authed, setAuthed] = useState(false)
  const [booting, setBooting] = useState(() => !!tokenStore.get())
  const [profile, setProfile] = useState(seedProfile)
  // Live counts pushed by the server; `requestsTick` bumps on every push so open lists refetch.
  const [counts, setCounts] = useState({ pending: 0 })
  const [requestsTick, setRequestsTick] = useState(0)
  const [toasts, setToasts] = useState([])

  const toast = useCallback((kind, message) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, kind, message }])
    // Errors stay until dismissed; successes clear themselves.
    if (kind !== 'error') setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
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
    if (!authed) return
    const ctl = new AbortController()
    streamEvents('/super-admin/events', (ev, d) => { if (ev === 'requests') { setCounts(d); setRequestsTick((n) => n + 1) } }, ctl.signal)
    return () => ctl.abort()
  }, [authed])

  const value = useMemo(() => ({
    authed, booting, profile, requestsTick, toasts, toast, dismissToast,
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
  }), [authed, booting, profile, counts, requestsTick, toasts, toast, dismissToast])

  return <Store.Provider value={value}>{children}</Store.Provider>
}
