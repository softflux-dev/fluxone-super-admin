export const filterLabel = 'block min-w-0 space-y-1.5 text-sm font-medium text-foreground'
export const filterControl = 'h-10 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm'

export function DateRangeFields({ from, to, onChange }) {
  return (
    <div className="grid min-w-0 grid-cols-2 gap-3">
      <label className={filterLabel}>
        <span>From</span>
        <input type="date" value={from} max={to || undefined}
          onChange={(event) => onChange({ from: event.target.value, to })} className={filterControl} />
      </label>
      <label className={filterLabel}>
        <span>To</span>
        <input type="date" value={to} min={from || undefined}
          onChange={(event) => onChange({ from, to: event.target.value })} className={filterControl} />
      </label>
    </div>
  )
}
