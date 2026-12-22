import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react'
import { Ban, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleX, Clock, Info, Minus, TriangleAlert, X } from 'lucide-react'
import { cn, initials } from '@/lib/utils'
import { useStore } from '@/store'

// Brand-only status: good = soft purple, stopped = filled deep plum, waiting = plain outline.
// Each one also carries its own icon and word, so nothing depends on colour.
const OUT = 'border-primary/25 bg-accent text-accent-foreground'
const DARK = 'border-plum bg-plum text-white'
const SOFT = 'border-border bg-white text-muted-foreground'
const STATUS = {
  Active: { cls: OUT, icon: CheckCircle2 },
  Approved: { cls: OUT, icon: CheckCircle2 },
  Blocked: { cls: DARK, icon: Ban },
  Rejected: { cls: DARK, icon: CircleX },
  Pending: { cls: SOFT, icon: Clock },
  Cancelled: { cls: SOFT + ' text-muted-foreground', icon: Minus },
}

export function StatusBadge({ status, className }) {
  const s = STATUS[status] || STATUS.Cancelled
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap', s.cls, className)}>
      <s.icon className="size-3" aria-hidden />{status}
    </span>
  )
}

export function Avatar({ name, src, size = 'md', className }) {
  const sz = { sm: 'size-9 text-xs rounded-xl', md: 'size-11 text-sm rounded-2xl', lg: 'size-20 text-2xl rounded-3xl' }[size]
  return src ? (
    <img src={src} alt="" className={cn(sz, 'object-cover outline -outline-offset-1 outline-black/10', className)} />
  ) : (
    <span aria-hidden className={cn('grid shrink-0 place-items-center bg-muted font-semibold text-foreground ring-1 ring-border ring-inset', sz, className)}>{initials(name)}</span>
  )
}

export function PageHeader({ title, description, actions, eyebrow, className }) {
  return (
    <header className={cn('flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">{eyebrow}</p>}
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">{actions}</div>}
    </header>
  )
}

/* Sliding-indicator tabs (indicator travels between tabs) */
export function Tabs({ id, tabs, value, onChange, className }) {
  const onKey = (e) => {
    const i = tabs.findIndex((t) => t.key === value)
    const next = e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length] : e.key === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length] : null
    if (next) { e.preventDefault(); onChange(next.key); document.getElementById(`${id}-tab-${next.key}`)?.focus() }
  }
  return (
    <div role="tablist" onKeyDown={onKey} className={cn('inline-flex gap-1 rounded-2xl bg-muted p-1', className)}>
      {tabs.map((t) => {
        const on = t.key === value
        return (
          <button key={t.key} id={`${id}-tab-${t.key}`} role="tab" type="button" aria-selected={on} aria-controls={`${id}-panel`} tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.key)}
            className={cn('relative flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150', on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {on && <motion.span layoutId={`${id}-ind`} transition={{ type: 'spring', duration: 0.4, bounce: 0 }} className="absolute inset-0 rounded-xl bg-white shadow-card" />}
            <span className="relative flex items-center gap-2">{t.icon && <t.icon className="size-4" aria-hidden />}{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}
export const panelProps = (id, value) => ({ role: 'tabpanel', id: `${id}-panel`, 'aria-labelledby': `${id}-tab-${value}` })

/* Single-choice pill filter */
export function Segmented({ id, label, options, value, onChange }) {
  const onKey = (e) => {
    const i = options.findIndex((o) => o.value === value)
    const next = e.key === 'ArrowRight' ? options[(i + 1) % options.length] : e.key === 'ArrowLeft' ? options[(i - 1 + options.length) % options.length] : null
    if (next) { e.preventDefault(); onChange(next.value); document.getElementById(`${id}-${next.value}`)?.focus() }
  }
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className="inline-flex gap-1 rounded-xl bg-muted p-1">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button key={o.value} id={`${id}-${o.value}`} role="radio" aria-checked={on} tabIndex={on ? 0 : -1} type="button" onClick={() => onChange(o.value)}
            className={cn('relative h-9 rounded-lg px-3.5 text-[13px] font-semibold transition-colors duration-150', on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {on && <motion.span layoutId={`${id}-seg`} transition={{ type: 'spring', duration: 0.35, bounce: 0 }} className="absolute inset-0 rounded-lg bg-white shadow-card" />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Pagination({ page, perPage, total, onPage, onPerPage, sizes = [8, 20, 50] }) {
  const pages = Math.max(1, Math.ceil(total / perPage))
  if (total <= Math.min(perPage, sizes[0])) return null
  const from = (page - 1) * perPage + 1, to = Math.min(total, page * perPage)
  const nav = 'grid size-10 place-items-center rounded-xl text-muted-foreground transition-[background-color,scale] duration-150 hover:bg-muted enabled:active:scale-[0.96] disabled:opacity-35'
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <p className="tnum text-[13px] text-muted-foreground">Showing <b className="font-semibold text-foreground">{from}–{to}</b> of {total}</p>
        {onPerPage && <><label htmlFor="page-size" className="sr-only">Rows per page</label><select id="page-size" value={perPage} onChange={(e) => onPerPage(Number(e.target.value))} className="h-9 rounded-lg bg-muted px-2 text-[13px] font-semibold outline-none focus-visible:outline-2 focus-visible:outline-primary">{sizes.map((n) => <option key={n} value={n}>{n} / page</option>)}</select></>}
      </div>
      <div className="flex items-center gap-1">
        <button className={nav} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="size-4" aria-hidden /></button>
        <span className="tnum min-w-16 text-center text-[13px] font-semibold" aria-live="polite">{page} / {pages}</span>
        <button className={nav} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="size-4" aria-hidden /></button>
      </div>
    </nav>
  )
}

export function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"><Icon className="size-7" aria-hidden /></div>
      <p className="text-base font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground text-pretty">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function SkeletonRows({ rows = 6, cols = 5 }) {
  return Array.from({ length: rows }, (_, r) => (
    <tr key={r} aria-hidden>
      {Array.from({ length: cols }, (_, c) => (
        <td key={c} className="px-4 py-4 first:pl-6 last:pr-6">
          <div className="h-4 rounded-md bg-[linear-gradient(90deg,#f4f4f5_30%,#fafafa_50%,#f4f4f5_70%)] bg-[length:200%_100%] motion-safe:animate-[shimmer_1.4s_linear_infinite]" style={{ width: `${55 + ((r * 7 + c * 13) % 40)}%` }} />
        </td>
      ))}
    </tr>
  ))
}

// Brief fake latency so loading states are visible in the UI-only build
export function useFakeLoad(ms = 450) {
  const [loading, setLoading] = useState(true)
  useEffect(() => { const t = setTimeout(() => setLoading(false), ms); return () => clearTimeout(t) }, [ms])
  return loading
}

export function CountUp({ value, className }) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(reduce ? value : 0)
  useEffect(() => {
    if (reduce) { setN(value); return }
    const c = animate(0, value, { duration: 0.9, ease: [0.2, 0, 0, 1], onUpdate: (v) => setN(Math.round(v)) })
    return () => c.stop()
  }, [value, reduce])
  return <span className={cn('tnum', className)}>{n}</span>
}

export function DateRange({ from, to, onChange }) {
  const cls = 'h-11 rounded-xl border border-transparent bg-white px-3 text-base sm:text-sm shadow-input outline-none transition-[box-shadow] duration-150 hover:shadow-[0_0_0_1px_#a1a1aa] focus-visible:shadow-[0_0_0_2px_#8e238f,0_0_0_5px_#8e238f26]'
  return (
    <div className="flex w-full items-center gap-2 lg:w-auto">
      <label className="sr-only" htmlFor="dr-from">Created from</label>
      <input id="dr-from" type="date" value={from} max={to || undefined} onChange={(e) => onChange({ from: e.target.value, to })} className={`min-w-0 flex-1 lg:flex-none ${cls}`} />
      <span className="text-muted-foreground" aria-hidden>→</span>
      <label className="sr-only" htmlFor="dr-to">Created to</label>
      <input id="dr-to" type="date" value={to} min={from || undefined} onChange={(e) => onChange({ from, to: e.target.value })} className={`min-w-0 flex-1 lg:flex-none ${cls}`} />
    </div>
  )
}

const T_ICON = { success: Check, error: TriangleAlert, info: Info }
const T_CLS = { success: 'bg-plum', error: 'bg-plum', info: 'bg-plum' } // the icon, not the colour, tells them apart

export function Toasts() {
  const { toasts, dismissToast } = useStore()
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[70] flex w-[min(calc(100vw-2rem),380px)] flex-col gap-2" role="region" aria-label="Notifications">
      <div role="status" aria-live="polite" className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = T_ICON[t.kind] || Info
            return (
              <motion.div key={t.id} layout
                initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.28, ease: [0.2, 0, 0, 1] } }}
                exit={{ opacity: 0, x: 24, transition: { duration: 0.15 } }}
                className="pointer-events-auto flex items-start gap-3 rounded-2xl bg-white p-3.5 pr-2 shadow-pop">
                <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-white', T_CLS[t.kind])}><Icon className="size-3.5" aria-hidden /></span>
                <p className="flex-1 py-0.5 text-sm font-medium text-pretty">{t.message}</p>
                <button onClick={() => dismissToast(t.id)} aria-label="Dismiss notification" className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><X className="size-4" aria-hidden /></button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}
