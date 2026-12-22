import { cn } from '@/lib/utils'
import { Children, useId } from 'react'
import { FilterX } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SearchInput } from '@/components/ui/SearchInput'
import { DateRangeFields, filterControl, filterLabel } from '@/components/shared/DateRangeFields'
import { SurfaceCard } from '@/components/shared/SurfaceCard'

export function SearchStatusFilters({
  searchLabel, q, onSearchChange, status, options, onStatusChange, range, onDateChange, onClear, children,
}) {
  const searchId = useId()
  const extraCount = Children.count(children)

  return (
    <SurfaceCard className="mb-4 p-3 sm:p-4">
      <div style={{ '--extra-filter-count': extraCount }} className={cn(
        'grid items-end gap-3 sm:grid-cols-2',
        extraCount > 0
          ? 'xl:grid-cols-[minmax(9rem,1.5fr)_minmax(7rem,0.7fr)_repeat(var(--extra-filter-count),minmax(7rem,0.75fr))_minmax(15rem,1.45fr)_auto]'
          : 'xl:grid-cols-[minmax(0,1fr)_minmax(9rem,0.55fr)_minmax(17rem,1fr)_auto]',
      )}>
        <div className={filterLabel}>
          <label htmlFor={searchId}>Search</label>
          <SearchInput id={searchId} label={searchLabel} value={q} onChange={onSearchChange} placeholder={searchLabel} />
        </div>
        <label className={filterLabel}>
          <span>Status</span>
          <select className={filterControl} value={status} onChange={(event) => onStatusChange(event.target.value)}>
            {options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {children}
        <DateRangeFields {...range} onChange={onDateChange} />
        {onClear && <Button variant="ghost" size="sm" className="justify-self-start" onClick={onClear}>
          <FilterX className="size-4" aria-hidden />Clear
        </Button>}
      </div>
    </SurfaceCard>
  )
}
