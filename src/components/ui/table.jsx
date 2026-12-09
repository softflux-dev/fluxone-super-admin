import { Ban, Eye, Pencil, Send, Unlock, Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

// Same table anatomy as the Flux One company app: slate header band, "List of …" card,
// dense rows, status badge, sticky icon-only Actions column (no ⋮ menus).
export const th = 'bg-slate-200/80 px-2 py-3 text-left text-xs font-medium whitespace-nowrap text-slate-700 sm:px-3 first:pl-4 last:pr-4'
export const td = 'px-2 py-3 align-middle sm:px-3 first:pl-4 last:pr-4'
export const stickyTh = `${th} sticky right-0 z-[1]`
export const stickyTd = `${td} sticky right-0 z-[1] bg-card whitespace-nowrap group-hover:bg-muted`

export function TableCard({ title, description, children, busy = false }) {
  return (
    <section className="surface overflow-hidden" aria-label={title} aria-busy={busy}>
      <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5"><h2 className="text-base font-bold">{title}</h2>{description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}</div>
      <div className={cn('transition-opacity duration-150', busy && 'opacity-60')}>{children}</div>
    </section>
  )
}

// Filter bar that sits above the table card (search + status segmented + dates).
export function FilterBar({ children }) {
  return <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-card p-3.5 shadow-card lg:flex-row lg:flex-wrap lg:items-center">{children}</div>
}

export function DataCard({ children }) {
  return <article className="rounded-xl border border-border bg-slate-50/60 px-3 py-3">{children}</article>
}

const TONE = {
  view: 'text-purple-600 hover:bg-purple-50 hover:text-purple-800',
  edit: 'text-sky-600 hover:bg-sky-50 hover:text-sky-800',
  block: 'text-rose-600 hover:bg-rose-50 hover:text-rose-800',
  unblock: 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-900',
  resend: 'text-amber-600 hover:bg-amber-50 hover:text-amber-800',
  approve: 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700',
  reject: 'text-red-600 hover:bg-rose-50 hover:text-rose-700',
}
const ICON = { view: Eye, edit: Pencil, block: Ban, unblock: Unlock, resend: Send, approve: Check, reject: X }
const LABEL = { view: 'View', edit: 'Edit', block: 'Block', unblock: 'Unblock', resend: 'Resend password link', approve: 'Approve', reject: 'Reject' }

export function ActionIconButton({ action, label, onClick, disabled, subject }) {
  const Icon = ICON[action]
  const text = label || LABEL[action]
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={text} aria-label={subject ? `${text} — ${subject}` : text}
      className={cn('grid size-8 cursor-pointer place-items-center rounded-lg transition-[background-color,color,scale] duration-150 enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary', TONE[action])}>
      <Icon className="size-4" aria-hidden />
    </button>
  )
}

// Show only the actions you pass handlers for.
export function RowActions({ subject, onView, onEdit, onResend, onBlock, onUnblock, onApprove, onReject, className }) {
  const btn = (action, onClick) => onClick && <ActionIconButton key={action} action={action} onClick={onClick} subject={subject} />
  return (
    <div className={cn('inline-flex items-center justify-start gap-1.5', className)}>
      {btn('view', onView)}{btn('edit', onEdit)}{btn('resend', onResend)}{btn('approve', onApprove)}{btn('reject', onReject)}{btn('block', onBlock)}{btn('unblock', onUnblock)}
    </div>
  )
}
