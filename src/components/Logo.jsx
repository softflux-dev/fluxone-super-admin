import { cn } from '@/lib/utils'

export function Logo({ className, light }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className={cn('grid size-10 place-items-center rounded-xl text-lg font-black', light ? 'bg-white/95 text-primary' : 'brand-gradient text-white shadow-[0_8px_18px_-8px_rgb(142_35_143/0.8)]')} aria-hidden>F</span>
      <span className="leading-tight">
        <span className={cn('block text-[15px] font-bold tracking-tight', light && 'text-white')}>Flux One</span>
        <span className={cn('block text-[11px] font-semibold tracking-wide uppercase', light ? 'text-white/70' : 'text-muted-foreground')}>Super Admin</span>
      </span>
    </div>
  )
}
