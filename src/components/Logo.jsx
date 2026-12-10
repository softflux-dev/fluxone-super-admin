import { cn } from '@/lib/utils'

export function Logo({ className, light }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className={cn('grid size-9 place-items-center rounded-lg text-base font-bold', light ? 'bg-white text-foreground' : 'bg-primary text-white')} aria-hidden>F</span>
      <span className="leading-tight">
        <span className={cn('block text-[15px] font-semibold tracking-tight', light && 'text-white')}>Flux One</span>
        <span className={cn('block text-[11px] font-medium tracking-wide uppercase', light ? 'text-white/70' : 'text-muted-foreground')}>Super Admin</span>
      </span>
    </div>
  )
}
