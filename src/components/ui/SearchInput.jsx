import { Search, X } from 'lucide-react'

export function SearchInput({ value, onChange, placeholder, label }) {
  return (
    <div className="relative w-full lg:max-w-sm">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        type="search" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-transparent bg-white pr-10 pl-10 text-base shadow-input outline-none transition-[box-shadow] duration-150 placeholder:text-slate-400 hover:shadow-[0_0_0_1px_hsl(214_20%_72%)] focus-visible:shadow-[0_0_0_2px_#8e238f,0_0_0_5px_#8e238f26] sm:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-muted hover:text-foreground">
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  )
}
