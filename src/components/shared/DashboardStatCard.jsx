import { Link } from 'react-router-dom'
import { CountUp } from '@/components/ui/misc'
import { cn } from '@/lib/utils'

export function DashboardStatCard({ to, icon: Icon, label, value, note, tint }) {
  return (
    <Link
      to={to}
      className={cn(
        'relative flex h-full min-h-28 items-center gap-3.5 overflow-hidden rounded-2xl border border-border bg-card px-4 py-4.5',
        'bg-gradient-to-br to-card shadow-card transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md',
        'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-gradient-to-r before:from-[#8e238f] before:to-[#412283]',
        tint,
      )}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#8e238f] to-[#412283] text-white" aria-hidden>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        <CountUp value={value} className="mt-1 block text-xl font-semibold leading-tight tracking-tight text-foreground sm:text-2xl" />
        {note && <p className="mt-1.5 text-xs text-muted-foreground">{note}</p>}
      </div>
    </Link>
  )
}
