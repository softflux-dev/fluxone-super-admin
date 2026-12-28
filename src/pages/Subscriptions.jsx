import { useMemo, useState } from 'react'
import { Building2, Layers, Plus, SearchX, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SearchInput } from '@/components/ui/SearchInput'
import { Dialog } from '@/components/ui/Dialog'
import { Avatar, EmptyState, PageHeader, Segmented, StatusBadge, Tabs, panelProps } from '@/components/ui/misc'
import { FilterBar, RowActions, TableCard, stickyTd, stickyTh, td, th } from '@/components/ui/table'
import { TierDialog } from '@/components/subscriptions/TierDialog'
import { useStore } from '@/store'
import { useCompanies } from '@/lib/useCompanies'
import { useBilling, billing, companiesOnTier, tierHasHistory } from '@/lib/billingStore'
import { formatMoney, storedLimitText } from '@/lib/subscriptions'
import { cn } from '@/lib/utils'

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const priceText = (t, currency) => (t.price === 0 ? 'Free' : `${formatMoney(t.price, currency)} / ${t.billingCycle}`)
const employeesText = (l) => `BM ${storedLimitText(l.maxBranchManagers)} · IM ${storedLimitText(l.maxInventoryManagers)} · Cashier ${storedLimitText(l.maxCashiers)}`

// Limit cell: keeps "Not included" and "Unlimited" readable without colour.
function LimitCell({ value, className }) {
  return <span className={cn('tnum text-sm', className)}>{value}</span>
}

export default function SubscriptionsPage() {
  const { toast } = useStore()
  const [tab, setTab] = useState('tiers')
  const { tiers, defaultId, settings, ...shared } = useBilling()
  const companies = useCompanies()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [editor, setEditor] = useState(null) // { tier: null | tier }
  const [viewing, setViewing] = useState(null) // tier whose companies are listed

  const companiesOn = (tierId) => companiesOnTier({ assignments: shared.assignments }, tierId)
    .map((id) => companies.find((c) => c.id === id) ?? { id, name: id, adminEmail: '' })
  const companyName = (id) => companies.find((c) => c.id === id)?.name ?? id

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return tiers
      .filter((t) => (tab === 'tiers' ? t.kind === 'standard' : t.kind === 'custom'))
      .filter((t) => (status === 'all' ? true : t.status === status))
      .filter((t) => !term || t.name.toLowerCase().includes(term) || (t.companyId && companyName(t.companyId).toLowerCase().includes(term)))
  }, [tiers, tab, status, q]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveTier = async (payload) => {
    const err = await billing.saveTier(editor.tier?.id ?? null, payload)
    if (err) return toast('error', err)
    toast('success', editor.tier ? `${payload.name} saved. Limits apply to all companies on it.` : `${payload.name} created.`)
    setEditor(null)
  }

  const setActive = async (tier, next) => {
    const err = await billing.setTierStatus(tier.id, next)
    if (err) return toast('error', err)
    toast('success', `${tier.name} ${next ? 'activated' : 'deactivated'}.`)
  }
  // Spec §3.4: confirm before deactivating, and say why when companies still hold the tier.
  const [deactivating, setDeactivating] = useState(null)
  const confirmDeactivate = () => { setActive(deactivating, false); setDeactivating(null) }

  const isTiersTab = tab === 'tiers'
  const empty = rows.length === 0

  return (
    <>
      <PageHeader eyebrow={null} title="Subscriptions"
        description="Define the tiers companies can subscribe to, and the limits each one allows."
        actions={isTiersTab && <Button onClick={() => setEditor({ tier: null })}><Plus className="size-4" aria-hidden />Create tier</Button>} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Tabs id="sub-tabs" value={tab} onChange={setTab} tabs={[{ key: 'tiers', label: 'Tiers', icon: Layers }, { key: 'custom', label: 'Custom tiers', icon: SlidersHorizontal }]} />
        <div className="w-full sm:w-64">
          <SearchInput label={isTiersTab ? 'Search tiers' : 'Search tiers or companies'} value={q} onChange={setQ} placeholder={isTiersTab ? 'Search tiers' : 'Search tiers or companies'} />
        </div>
      </div>

      <div {...panelProps('sub-tabs', tab)}>
        <FilterBar>

          <div className="max-w-full overflow-x-auto overscroll-x-contain">
            <Segmented id="sub-status" label="Filter by status" value={status} onChange={setStatus}
              options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
          </div>
        </FilterBar>

        <TableCard title={isTiersTab ? 'List of tiers' : 'List of custom tiers'}
          description={isTiersTab ? 'Standard tiers available to every company. Deactivate a tier to hide it from plan dropdowns.' : 'Tiers made for one company. Created from the company’s account page.'}>
          <div className="relative overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr>
                <th className={th}>{isTiersTab ? 'Tier' : 'Company'}</th>
                {!isTiersTab && <th className={th}>Type</th>}
                <th className={th}>Price</th>
                <th className={th}>Branches</th>
                <th className={th}>Employees</th>
                <th className={th}>Products</th>
                <th className={th}>Bundles</th>
                {isTiersTab && <th className={th}>Companies</th>}
                <th className={th}>Status</th>
                <th className={stickyTh}>Actions</th>
              </tr></thead>
              <tbody>
                {rows.map((t) => {
                  const on = companiesOn(t.id).length
                  return (
                    <tr key={t.id} className="group border-t border-border/70 transition-colors duration-150 hover:bg-muted">
                      <td className={td}>
                        {isTiersTab ? (
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold">{t.name}</span>
                              {t.id === defaultId && <span className="rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-bold text-accent-foreground">Default</span>}
                            </div>
                            <span className="block text-[11px] text-muted-foreground">{t.description}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5">
                            <Avatar name={companyName(t.companyId)} size="sm" />
                            <div className="min-w-0">
                              <span className="block text-sm font-semibold">{companyName(t.companyId)}</span>
                              <span className="block text-[11px] text-muted-foreground">{t.name}</span>
                            </div>
                          </div>
                        )}
                      </td>
                      {!isTiersTab && <td className={td}><span className="rounded-lg bg-muted px-2 py-1 text-xs font-semibold">{t.type}</span></td>}
                      <td className={cn(td, 'tnum text-sm whitespace-nowrap')}>{priceText(t, settings.billingCurrency)}</td>
                      <td className={td}><LimitCell value={storedLimitText(t.limits.maxBranches)} /></td>
                      <td className={cn(td, 'text-xs')}>{employeesText(t.limits)}{t.limits.maxTotalEmployees && <span className="block text-[11px] text-muted-foreground">Total cap {storedLimitText(t.limits.maxTotalEmployees)}</span>}</td>
                      <td className={td}><LimitCell value={storedLimitText(t.limits.maxProducts)} /></td>
                      <td className={td}><LimitCell value={storedLimitText(t.limits.maxBundles)} /></td>
                      {isTiersTab && (
                        <td className={td}>
                          <button type="button" onClick={() => setViewing(t)} className="rounded-lg px-2 py-1 text-sm font-semibold text-foreground underline-offset-4 hover:underline">
                            {on} {on === 1 ? 'company' : 'companies'}
                          </button>
                        </td>
                      )}
                      <td className={td}><StatusBadge status={cap(t.status)} /></td>
                      {isTiersTab ? (
                        <td className={stickyTd}>
                          <RowActions subject={t.name}
                            onEdit={() => setEditor({ tier: t })}
                            onView={() => setViewing(t)}
                            extra={[
                              t.status === 'active'
                                ? { label: 'Deactivate', icon: undefined, onSelect: () => setDeactivating(t) }
                                : { label: 'Activate', icon: undefined, onSelect: () => setActive(t, true) },
                              // Spec §3.4: delete only when no company has ever held the tier.
                              !tierHasHistory({ assignments: shared.assignments }, t.id) && t.id !== defaultId
                                && { label: 'Delete', icon: undefined, onSelect: async () => { const err = await billing.deleteTier(t.id); if (err) toast('error', err); else toast('success', `${t.name} deleted.`) } },
                            ].filter(Boolean)} />
                        </td>
                      ) : (
                        <td className={stickyTd}><RowActions subject={t.name} onEdit={() => setEditor({ tier: t })} /></td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {empty && (
            q || status !== 'all'
              ? <EmptyState icon={SearchX} title="No tiers match" body="Try a different name or clear the status filter." />
              : <EmptyState icon={Building2} title={isTiersTab ? 'No tiers yet' : 'No custom tiers yet'} body={isTiersTab ? 'Create the first tier to start assigning plans.' : 'Custom tiers appear here once a company has one.'} />
          )}
        </TableCard>
      </div>

      <Dialog open={!!deactivating} onClose={() => setDeactivating(null)} size="sm" title={deactivating ? `Deactivate ${deactivating.name}?` : ''}
        description="It is hidden from plan dropdowns. Companies already on it keep it until they change plan."
        footer={deactivating && (() => {
          const n = companiesOn(deactivating.id).length
          return <>
            <Button variant="secondary" onClick={() => setDeactivating(null)}>Cancel</Button>
            <Button variant="danger" disabled={n > 0} onClick={confirmDeactivate}>Deactivate</Button>
          </>
        })()}>
        {deactivating && (companiesOn(deactivating.id).length > 0
          ? <p role="alert" className="text-sm">{companiesOn(deactivating.id).length} {companiesOn(deactivating.id).length === 1 ? 'company is' : 'companies are'} on {deactivating.name}. It cannot be deactivated while any company holds it.</p>
          : <p className="text-sm">No company is on this tier.</p>)}
      </Dialog>

      {editor && (
        <TierDialog key={editor.tier?.id ?? 'new'} open onClose={() => setEditor(null)} custom={editor.tier?.kind === 'custom'}
          tier={editor.tier} tiers={tiers} companyCount={editor.tier ? companiesOn(editor.tier.id).length : 0}
          defaultTier={tiers.find((t) => t.id === defaultId)} onSave={saveTier} />
      )}

      <Dialog open={!!viewing} onClose={() => setViewing(null)} size="sm" title={viewing ? `Companies on ${viewing.name}` : ''}
        description="Companies whose current plan is this tier.">
        {viewing && (
          <ul className="space-y-2">
            {companiesOn(viewing.id).map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                <Avatar name={c.name} size="sm" />
                <div className="min-w-0"><p className="truncate text-sm font-semibold">{c.name}</p><p className="truncate text-xs text-muted-foreground">{c.adminEmail}</p></div>
              </li>
            ))}
            {companiesOn(viewing.id).length === 0 && <li className="text-sm text-muted-foreground">No company is on this tier.</li>}
          </ul>
        )}
      </Dialog>
    </>
  )
}
