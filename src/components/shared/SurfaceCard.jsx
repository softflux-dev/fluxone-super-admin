import { cn } from '@/lib/utils'

export function SurfaceCard({ title, description, children, className, headingClassName, busy }) {
  return (
    <section
      aria-label={title}
      aria-busy={busy}
      className={cn('rounded-2xl border border-border bg-card shadow-[0_8px_24px_rgba(15,23,42,0.04)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)]', className)}
    >
      {(title || description) && (
        <div className={headingClassName}>
          {title && <h2 className="text-base font-semibold text-foreground sm:text-lg">{title}</h2>}
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      )}
      {children}
    </section>
  )
}
