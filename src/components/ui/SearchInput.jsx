import { cn } from '@/lib/utils'
import { filterControl } from '@/components/shared/DateRangeFields'
import { Search, X } from 'lucide-react'

export function SearchInput({ id, value, onChange, placeholder, label }) {
  return (
    <div className="relative w-full">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        id={id} type="search" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className={cn(filterControl, 'pr-10 pl-9 font-normal placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden')}
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  )
}
