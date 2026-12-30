import { Ban, Check, Eye, Pencil, Send, Unlock, X } from 'lucide-react'

const baseClass = 'grid size-8 shrink-0 place-items-center rounded-lg outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring'
const neutral = 'text-slate-600 dark:text-slate-300'
const primary = 'text-primary'
const positive = 'text-emerald-700 dark:text-emerald-400'
const negative = 'text-red-700 dark:text-red-400'
const tones = { neutral, primary, positive, negative }

export function RowActions({ subject, onView, onEdit, onResend, onBlock, onUnblock, onApprove, onReject, extra = [] }) {
  const items = [
    onView && { label: 'View', icon: Eye, onClick: onView, tone: primary },
    onEdit && { label: 'Edit', icon: Pencil, onClick: onEdit, tone: neutral },
    onResend && { label: 'Resend password link', icon: Send, onClick: onResend, tone: primary },
    onApprove && { label: 'Approve', icon: Check, onClick: onApprove, tone: positive },
    onReject && { label: 'Reject', icon: X, onClick: onReject, tone: negative },
    onBlock && { label: 'Block', icon: Ban, onClick: onBlock, tone: negative },
    onUnblock && { label: 'Unblock', icon: Unlock, onClick: onUnblock, tone: positive },
    ...extra.filter(Boolean).map((action) => ({ ...action, tone: tones[action.tone] ?? neutral })),
  ].filter(Boolean)
  return (
    <div role="group" aria-label={subject ? `Actions for ${subject}` : 'Actions'} className="inline-flex flex-wrap justify-end gap-1">
      {items.map(({ label, icon: Icon, onClick, tone, disabled, hint }) => (
        <span key={label} className={disabled ? 'inline-flex cursor-not-allowed' : 'contents'} title={disabled ? hint ?? label : undefined}>
          <button type="button" onClick={onClick} disabled={disabled} aria-label={label}
            aria-description={disabled ? hint : undefined} title={disabled ? undefined : label}
            className={`${baseClass} ${tone} disabled:pointer-events-none disabled:opacity-40`}>
            <Icon className="size-4" aria-hidden />
          </button>
        </span>
      ))}
    </div>
  )
}
