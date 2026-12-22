import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

// Flat buttons. `danger` and `success` keep their names so callers stay readable,
// but neither uses a status colour: danger is dark, success is the brand accent.
export const blockButtonTone = 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-950'

const variants = {
  block: blockButtonTone,
  primary: 'bg-primary text-white hover:bg-[#7a1f7b]',
  secondary: 'border-border bg-white text-foreground hover:bg-muted',
  soft: 'bg-muted text-foreground hover:bg-zinc-200',
  ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
  danger: 'bg-plum text-white hover:bg-plum-hover',
  success: 'bg-primary text-white hover:bg-[#7a1f7b]',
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
        'transition-[scale,background-color,color] duration-150 ease-out',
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
