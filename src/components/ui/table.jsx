import { SurfaceCard } from '@/components/shared/SurfaceCard'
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
