import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const variants = {
  primary:
    'brand-gradient text-white shadow-[0_1px_0_rgb(255_255_255/0.18)_inset,0_8px_18px_-8px_rgb(142_35_143/0.7)] hover:brightness-110',
  secondary: 'bg-white text-foreground shadow-input hover:bg-muted',
  soft: 'bg-accent text-accent-foreground hover:bg-[#ecd9ef]',
  ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
  danger:
    'bg-red-600 text-white shadow-[0_8px_18px_-8px_rgb(220_38_38/0.7)] hover:bg-red-700',
  success:
    'bg-emerald-600 text-white shadow-[0_8px_18px_-8px_rgb(5_150_105/0.7)] hover:bg-emerald-700',
}
const sizes = { sm: 'h-9 px-3 text-[13px] gap-1.5', md: 'h-11 px-4 text-sm gap-2', icon: 'size-10 justify-center' }

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, type = 'button', ...props }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-xl border border-transparent font-semibold whitespace-nowrap',
        'transition-[scale,background-color,box-shadow,filter,color] duration-150 ease-out',
        'enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant], sizes[size], className,
      )}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
