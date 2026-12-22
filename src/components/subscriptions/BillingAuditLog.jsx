import { useMemo, useState } from 'react'
import { ScrollText } from 'lucide-react'
import { useBilling } from '@/lib/billingStore'
import { TableCard, FilterBar, th, td } from '@/components/ui/table'
import { EmptyState, Pagination } from '@/components/ui/misc'
import { SearchInput } from '@/components/ui/SearchInput'

// Spec §11: every billing change, with who, when, the old value and the new value. Read-only.
// Written by the billing store on each change; there is no separate module or permission for it.
const PAGE = 10

export function BillingAuditLog() {
  const { audit = [] } = useBilling()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? audit.filter((a) => [a.action, a.target, a.by, a.oldValue, a.newValue].some((v) => String(v).toLowerCase().includes(s))) : audit
  }, [audit, q])
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE)))
  const shown = rows.slice((current - 1) * PAGE, current * PAGE)

  return (
    <div>
      <FilterBar>
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="Search action, target or person" label="Search audit log" />
      </FilterBar>
      <TableCard title="Billing audit log" description="Every billing change, newest first. Entries cannot be edited or deleted.">
        {rows.length === 0 ? (
          <EmptyState icon={ScrollText} title={audit.length ? 'No matching entries' : 'No billing changes yet'} body={audit.length ? 'Try a different search.' : 'Tier, plan, invoice and payment changes appear here.'} />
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
