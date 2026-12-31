import { useCallback, useEffect, useState } from 'react'

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
const KEY = 'fx-sa-token'

export function publicAssetUrl(value) {
  if (!value) return null
  try {
    const url = new URL(value, new URL(BASE, window.location.origin))
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

export const tokenStore = {
  get: () => sessionStorage.getItem(KEY),
  set: (t) => sessionStorage.setItem(KEY, t),
  clear: () => sessionStorage.removeItem(KEY),
}

export class ApiError extends Error {
  constructor(message, status = 0, code = null) { super(message); this.status = status; this.code = code }
}

async function request(method, path, body) {
  const token = tokenStore.get()
  const multipart = body instanceof FormData
  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { 'X-Record-Ids': 'issued', ...(body && !multipart ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: multipart ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.')
  }
  const json = await res.json().catch(() => null)
  if (res.ok && json?.success !== false) return json?.data ?? null
  // A rejected token anywhere except the login form means the session is over.
  if (res.status === 401 && token && !path.startsWith('/super-admin/auth/login')) {
    tokenStore.clear()
    window.dispatchEvent(new Event('fx:unauthorized'))
  }
  throw new ApiError(json?.error || 'Something went wrong. Please try again.', res.status, json?.code)
}

// Loads a stored file with the session token and returns a local URL (previews, images in notes).
export async function fetchBlobUrl(path) {
  const token = tokenStore.get()
  let res
  try {
    res = await fetch(`${BASE}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {}, cache: 'no-store' })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.')
  }
  if (!res.ok) throw new ApiError('The file could not be opened. Please try again.', res.status)
  return URL.createObjectURL(await res.blob())
}

// Downloads a file (e.g. an invoice PDF) with the session token and saves it.
export async function download(path, filename) {
  const token = tokenStore.get()
  let res
  try {
    res = await fetch(`${BASE}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {}, cache: 'no-store' })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.')
  }
  if (!res.ok) throw new ApiError('The file could not be downloaded. Please try again.', res.status)
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
}

// Loads `path` (skips when null). Keeps the previous data on screen while a refetch runs.
export function useFetch(path) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!path) return
    let live = true
    setState((s) => ({ ...s, loading: true, error: null }))
    api.get(path).then(
      (data) => live && setState({ data, dataPath: path, error: null, loading: false }),
      (error) => live && setState((s) => ({ ...s, error, loading: false })),
    )
    return () => { live = false }
  }, [path, tick])
  const reload = useCallback(() => setTick((n) => n + 1), [])
  return { ...state, reload }
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

// Server-sent events over fetch (EventSource cannot send the Bearer header). Reconnects until `signal` aborts.
export function streamEvents(path, onEvent, signal) {
  const run = async () => {
    let delay = 1000
    while (!signal.aborted) {
      try {
        const res = await fetch(`${BASE}${path}`, { headers: { authorization: `Bearer ${tokenStore.get()}` }, signal })
        if (res.status === 401) return
        const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ''
        delay = 1000
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          let i
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const frame = buf.slice(0, i); buf = buf.slice(i + 2)
            const ev = /^event: (.+)$/m.exec(frame)?.[1]; const data = /^data: (.+)$/m.exec(frame)?.[1]
            if (ev && data) onEvent(ev, JSON.parse(data))
          }
        }
      } catch { if (signal.aborted) return }
      await new Promise((r) => setTimeout(r, delay)); delay = Math.min(delay * 2, 15000)
    }
  }
  run()
}
