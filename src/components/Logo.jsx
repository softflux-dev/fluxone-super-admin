import fluxOneLogo from '@/assets/fluxone-logo.png'
import { cn } from '@/lib/utils'

export function Logo({ className, light }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <img src={fluxOneLogo} alt="" width={36} height={36} className="size-9 shrink-0 rounded-full border border-border bg-slate-50 object-contain" draggable={false} />
      <span className="leading-tight">
        <span className={cn('block text-[15px] font-semibold tracking-tight', light && 'text-white')}>Flux One</span>
        <span className={cn('block text-[11px] font-medium tracking-wide uppercase', light ? 'text-white/70' : 'text-muted-foreground')}>Super Admin</span>
      </span>
    </div>
  )
}
