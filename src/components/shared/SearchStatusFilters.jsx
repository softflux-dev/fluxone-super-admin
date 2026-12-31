import { cn } from '@/lib/utils'
import { useId } from 'react'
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
  return (
    <SurfaceCard className="mb-4 p-3 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:[&>label]:flex-[1_1_9rem]">
        <div className={cn(filterLabel, 'sm:flex-[1.6_1_12rem]')}>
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
        {range && <div className="min-w-0 sm:flex-[1.3_1_16rem]"><DateRangeFields {...range} onChange={onDateChange} /></div>}
        {onClear && (
          <Button variant="secondary" size="md" className="w-full shrink-0 sm:w-auto" onClick={onClear}>
            <FilterX className="size-4" aria-hidden />Clear filters
          </Button>
        )}
      </div>
    </SurfaceCard>
  )
}
