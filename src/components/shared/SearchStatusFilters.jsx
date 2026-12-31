import { cn } from '@/lib/utils'
import { Children, useId } from 'react'
import { FilterX } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SearchInput } from '@/components/ui/SearchInput'
import { DateRangeFields, filterControl, filterLabel } from '@/components/shared/DateRangeFields'
import { SurfaceCard } from '@/components/shared/SurfaceCard'

// One filter row for every list page: search, status, any extra selects, optional date range, clear.
// Every field has a label above it, so all controls share one baseline (items-end) and one height.
// Pass `range` and `onDateChange` only on pages that filter by date.
export function SearchStatusFilters({
  searchLabel, q, onSearchChange, status, options, onStatusChange, range, onDateChange, onClear, children,
}) {
  const searchId = useId()
  // Wide grid on xl screens: one column per field, the date range as one wider column.
  const extraCount = Children.toArray(children).length
  const template = [
    'minmax(12rem,1.6fr)',
    options && 'minmax(9rem,0.8fr)',
    ...Array(extraCount).fill('minmax(9rem,0.9fr)'),
    range && 'minmax(15rem,1.3fr)',
    onClear && 'auto',
  ].filter(Boolean).join(' ')

  return (
    <SurfaceCard className="mb-4 p-3 sm:p-4">
      <div style={{ '--filter-columns': template }}
        className="grid items-end gap-3 sm:grid-cols-2 xl:[grid-template-columns:var(--filter-columns)]">
        <div className={cn(filterLabel, 'sm:col-span-2 xl:col-span-1')}>
          <label htmlFor={searchId}>Search</label>
          <SearchInput id={searchId} label={searchLabel} value={q} onChange={onSearchChange} placeholder={searchLabel} />
        </div>
        {options && (
          <label className={filterLabel}>
            <span>Status</span>
            <select className={filterControl} value={status} onChange={(event) => onStatusChange(event.target.value)}>
              {options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        )}
        {children}
        {range && <div className={cn('min-w-0 sm:col-span-2 xl:col-span-1')}><DateRangeFields {...range} onChange={onDateChange} /></div>}
        {onClear && (
          <Button variant="secondary" size="md" className="w-full xl:w-auto" onClick={onClear}>
            <FilterX className="size-4" aria-hidden />Clear filters
          </Button>
        )}
      </div>
    </SurfaceCard>
  )
}
