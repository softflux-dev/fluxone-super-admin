import { Ban, Check, Eye, Filter, Pencil, Send, Unlock, X } from 'lucide-react'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Menu } from '@/components/ui/Menu'
import { cn } from '@/lib/utils'

const head = 'bg-slate-200/80 px-2 py-3 text-left text-xs font-semibold whitespace-nowrap text-slate-600 sm:px-3 first:pl-4 last:pr-4 dark:bg-muted dark:text-slate-300'
const cell = 'px-2 py-3 align-middle sm:px-3 first:pl-4 last:pr-4'

export function Table({ className, ...props }) {
  return <table className={cn('w-full text-sm', className)} {...props} />
}

export function TableHead({ className, sticky, ...props }) {
  return <th scope="col" className={cn(head, sticky && 'sticky right-0 z-[1] bg-slate-200 text-right dark:bg-muted', className)} {...props} />
}

export function TableCell({ className, sticky, ...props }) {
  return <td className={cn(cell, sticky && 'sticky right-0 z-[1] bg-card text-right whitespace-nowrap group-hover:bg-muted', className)} {...props} />
}

export function TableRow({ className, ...props }) {
  return <tr className={cn('group border-b border-border transition-colors last:border-b-0 hover:bg-muted', className)} {...props} />
}

export function TableCard({ title, description, children, busy = false }) {
  return (
    <SurfaceCard title={title} description={description} busy={busy} className="overflow-hidden"
      headingClassName="px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
      <div className={cn('transition-opacity duration-150', busy && 'opacity-60')}>{children}</div>
    </SurfaceCard>
  )
}

// Class names used by the billing pages (same look as the header and cells above).
export const th = head
export const td = cell
export const stickyTh = cn(head, 'sticky right-0 z-[1] bg-slate-200 text-right dark:bg-muted')
export const stickyTd = cn(cell, 'sticky right-0 z-[1] bg-card text-right whitespace-nowrap group-hover:bg-muted')

// Filter bar above a table card (search, segmented status, dates).
export function FilterBar({ children }) {
  return (
    <div className="surface mb-4 flex flex-col gap-3 p-3.5 lg:flex-row lg:flex-wrap lg:items-center">
      <span className="hidden items-center gap-1.5 text-xs font-semibold text-muted-foreground lg:inline-flex"><Filter className="size-4" aria-hidden />Filters</span>
      {children}
    </div>
  )
}

export function DataCard({ children }) {
  return <article className="rounded-xl border border-border bg-card px-3 py-3">{children}</article>
}

// One three-dot menu per row. Only the actions you pass a handler for are listed.
export function RowActions({ subject, onView, onEdit, onResend, onBlock, onUnblock, onApprove, onReject, extra = [], className }) {
  const items = [
    onView && { label: 'View', icon: Eye, onSelect: onView },
    onEdit && { label: 'Edit', icon: Pencil, onSelect: onEdit },
    onResend && { label: 'Resend password link', icon: Send, onSelect: onResend },
    onApprove && { label: 'Approve', icon: Check, onSelect: onApprove },
    onReject && { label: 'Reject', icon: X, onSelect: onReject },
    onBlock && { label: 'Block', icon: Ban, onSelect: onBlock },
    onUnblock && { label: 'Unblock', icon: Unlock, onSelect: onUnblock },
    ...extra,
  ].filter(Boolean)
  return <Menu label={subject ? `Actions for ${subject}` : 'Actions'} items={items} className={cn('size-9', className)} />
}
