import { cn } from '@/lib/utils'

export function ResponsiveDataShell({ mobile, desktop }) {
  return (
    <>
      <div className="space-y-3 px-4 pb-4 md:hidden">{mobile}</div>
      <div className="relative hidden overflow-x-auto overscroll-x-contain md:block">{desktop}</div>
    </>
  )
}

export function DataCard({ children, className }) {
  return <article className={cn('rounded-xl border border-border bg-slate-50/60 px-3 py-3 dark:bg-muted/40', className)}>{children}</article>
}
