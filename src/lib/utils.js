import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...inputs) => twMerge(clsx(inputs))

const date = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })

export const fmtDate = (iso) => date.format(new Date(iso))
export const formatDateTime = (iso) => `${date.format(new Date(iso))} · ${time.format(new Date(iso))}`

export const initials = (name) =>
  (typeof name === 'string' ? name : '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim())

// Deterministic hue for avatar tiles
