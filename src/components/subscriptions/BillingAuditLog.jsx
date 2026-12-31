import { useMemo, useState } from 'react'
import { ScrollText } from 'lucide-react'
import { useBilling } from '@/lib/billingStore'
import { TableCard, th, td } from '@/components/ui/table'
import { EmptyState, Pagination } from '@/components/ui/misc'
import { Button } from '@/components/ui/Button'
import { filterControl, filterLabel } from '@/components/shared/DateRangeFields'
import { SearchStatusFilters } from '@/components/shared/SearchStatusFilters'

// Spec §11: every billing change, with who, when, the old value and the new value. Read-only.
// Written by the billing store on each change; there is no separate module or permission for it.
const PAGE = 10
const EMPTY_RANGE = { from: '', to: '' }
const targetTypeLabel = (value) => value.replace(/[_-]/g, ' ').replace(/^./, (first) => first.toUpperCase())

function AuditSelect({ label, allLabel, options, value, onChange, format = (option) => option }) {
  return (
    <label className={filterLabel}>
      <span>{label}</span>
      <select className={filterControl} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((option) => <option key={option} value={option}>{format(option)}</option>)}
      </select>
    </label>
  )
}

export function BillingAuditLog() {
  const { audit = [] } = useBilling()
  const [q, setQ] = useState('')
  const [action, setAction] = useState('')
  const [targetType, setTargetType] = useState('')
  const [range, setRange] = useState(EMPTY_RANGE)
  const [page, setPage] = useState(1)

  const options = useMemo(() => {
    const valuesFor = (field) => [...new Set(audit.map((entry) => entry[field]).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b))
    return { actions: valuesFor('action'), targetTypes: valuesFor('targetType') }
  }, [audit])

  const rows = useMemo(() => {
    const search = q.trim().toLowerCase()
    return audit.filter((entry) => {
      const date = entry.at.slice(0, 10)
      return (!action || entry.action === action)
        && (!targetType || entry.targetType === targetType)
        && (!range.from || date >= range.from)
        && (!range.to || (date && date <= range.to))
        && (!search || [entry.action, entry.target, entry.by, entry.oldValue, entry.newValue]
          .some((value) => String(value ?? '').toLowerCase().includes(search)))
    })
  }, [audit, q, action, targetType, range])
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE)))
  const shown = rows.slice((current - 1) * PAGE, current * PAGE)
  const hasFilters = Boolean(q || action || targetType || range.from || range.to)
  const onFilter = (setValue) => (value) => { setValue(value); setPage(1) }
  const clearFilters = () => {
    setQ('')
    setAction('')
    setTargetType('')
    setRange(EMPTY_RANGE)
    setPage(1)
  }

  return (
    <div>
      <SearchStatusFilters searchLabel="Search audit log" q={q} onSearchChange={onFilter(setQ)}
        range={range} onDateChange={onFilter(setRange)} onClear={hasFilters ? clearFilters : undefined}>
        <AuditSelect label="Action" allLabel="All actions" options={options.actions} value={action} onChange={onFilter(setAction)} />
        <AuditSelect label="Target type" allLabel="All target types" options={options.targetTypes} value={targetType}
          onChange={onFilter(setTargetType)} format={targetTypeLabel} />
      </SearchStatusFilters>
      <TableCard title="Billing audit log" description="Every billing change, newest first. Entries cannot be edited or deleted.">
        {rows.length === 0 ? (
          <EmptyState icon={ScrollText} title={hasFilters ? 'No matching entries' : 'No billing changes yet'}
            body={hasFilters ? 'Try a different search or clear the filters.' : 'Tier, plan, invoice and payment changes appear here.'}
            action={hasFilters && <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr>
                  <th className={th}>When</th><th className={th}>Who</th><th className={th}>Action</th><th className={th}>Target</th><th className={th}>Old value</th><th className={th}>New value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {shown.map((a, i) => (
                  <tr key={`${a.at}-${a.target}-${i}`} className="group">
                    <td className={`${td} whitespace-nowrap tnum text-xs text-muted-foreground`}>{a.at}</td>
                    <td className={td}>{a.by}</td>
                    <td className={`${td} font-medium`}>{a.action}</td>
                    <td className={`${td} max-w-[220px] truncate`} title={a.target}>{a.target}</td>
                    <td className={`${td} text-muted-foreground`}>{a.oldValue}</td>
                    <td className={td}>{a.newValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > PAGE && <Pagination page={current} perPage={PAGE} total={rows.length} onPage={setPage} onPerPage={() => {}} sizes={[PAGE]} />}
      </TableCard>
    </div>
  )
}
