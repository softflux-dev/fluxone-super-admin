import { Ban, Check, Eye, Pencil, Send, Unlock, X } from 'lucide-react'
import { Menu } from '@/components/ui/Menu'
import { cn } from '@/lib/utils'

// Same table anatomy as the Flux One company app: grey header band, "List of …" card,
// dense rows, status badge, and one three-dot menu per row for its actions.
export const th = 'bg-zinc-100 px-2 py-3 text-left text-xs font-semibold whitespace-nowrap text-zinc-600 sm:px-3 first:pl-4 last:pr-4'
export const td = 'px-2 py-3 align-middle sm:px-3 first:pl-4 last:pr-4'
export const stickyTh = `${th} sticky right-0 z-[1] text-right`
export const stickyTd = `${td} sticky right-0 z-[1] bg-card text-right whitespace-nowrap group-hover:bg-muted`

export function TableCard({ title, description, children, busy = false }) {
  return (
    <section className="surface overflow-hidden" aria-label={title} aria-busy={busy}>
      <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5"><h2 className="text-base font-semibold">{title}</h2>{description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}</div>
      <div className={cn('transition-opacity duration-150', busy && 'opacity-60')}>{children}</div>
    </section>
  )
}

// Filter bar that sits above the table card (search + status segmented + dates).
export function FilterBar({ children }) {
  return <div className="surface mb-4 flex flex-col gap-3 p-3.5 lg:flex-row lg:flex-wrap lg:items-center">{children}</div>
}

export function DataCard({ children }) {
  return <article className="rounded-xl border border-border bg-white px-3 py-3">{children}</article>
}

// One three-dot menu per row. Only the actions you pass a handler for are listed.
export function RowActions({ subject, onView, onEdit, onResend, onBlock, onUnblock, onApprove, onReject, className }) {
  const items = [
    onView && { label: 'View', icon: Eye, onSelect: onView },
    onEdit && { label: 'Edit', icon: Pencil, onSelect: onEdit },
    onResend && { label: 'Resend password link', icon: Send, onSelect: onResend },
    onApprove && { label: 'Approve', icon: Check, onSelect: onApprove },
    onReject && { label: 'Reject', icon: X, onSelect: onReject },
    onBlock && { label: 'Block', icon: Ban, onSelect: onBlock },
    onUnblock && { label: 'Unblock', icon: Unlock, onSelect: onUnblock },
  ].filter(Boolean)
  return <Menu label={subject ? `Actions for ${subject}` : 'Actions'} items={items} className={cn('size-9', className)} />
}
