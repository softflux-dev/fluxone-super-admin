import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Ban, Building2, Check, Layers, Plus, RefreshCw, SearchX, SlidersHorizontal, Star, Trash2, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Avatar, EmptyState, PageHeader, SkeletonRows, StatusBadge, TablePagination, Tabs, panelProps } from '@/components/ui/misc'
import { TableCard, stickyTd, stickyTh, td, th } from '@/components/ui/table'
import { RowActions } from '@/components/shared/RowActions'
import { filterControl, filterLabel } from '@/components/shared/DateRangeFields'
import { SearchStatusFilters } from '@/components/shared/SearchStatusFilters'
import { TierDialog } from '@/components/subscriptions/TierDialog'
import { EditLicenseDialog } from '@/components/subscriptions/EditLicenseDialog'
import { useStore } from '@/store'
import { useCompanies } from '@/lib/useCompanies'
import { useBilling, billing, companiesOnTier, refreshBilling } from '@/lib/billingStore'
import { BILLING_CYCLES, formatMoney, storedLimitText } from '@/lib/subscriptions'
import { cn } from '@/lib/utils'

const EMPTY_TIER_FILTERS = { billingCycle: '', usage: '' }
const EMPTY_CUSTOM_FILTERS = { type: '', companyId: '' }

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const priceText = (t, currency) => (t.price === 0 ? 'Free' : `${formatMoney(t.price, currency)} / ${t.billingCycle}`)
const employeesText = (l) => `BM ${storedLimitText(l.maxBranchManagers)} · IM ${storedLimitText(l.maxInventoryManagers)} · Cashier ${storedLimitText(l.maxCashiers)}`

// Limit cell: keeps "Not included" and "Unlimited" readable without colour.
function LimitCell({ value, className }) {
  return <span className={cn('tnum text-sm', className)}>{value}</span>
}

export default function SubscriptionsPage() {
  const { toast } = useStore()
  // ?tab=custom opens the Custom tiers tab (linked from a company's Subscription tab).
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'custom' ? 'custom' : 'tiers'
  const isTiersTab = tab === 'tiers'
  const setTab = (key) => setParams(key === 'custom' ? { tab: 'custom' } : {}, { replace: true })
  const { tiers, defaultId, settings, loaded, loading, error: loadError, assignments } = useBilling()
  const companies = useCompanies()
  // First load: show skeleton rows, not the "No tiers yet" message. A failed first load gets a retry.
  const firstLoad = !loaded && !loadError
  const failed = !loaded && !!loadError
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [tierFilters, setTierFilters] = useState(EMPTY_TIER_FILTERS)
  const [customFilters, setCustomFilters] = useState(EMPTY_CUSTOM_FILTERS)
  const [pagination, setPagination] = useState({
    tiers: { page: 1, perPage: 8 },
    custom: { page: 1, perPage: 8 },
  })
  const [editor, setEditor] = useState(null) // { tier: null | tier }
  const [viewing, setViewing] = useState(null) // tier whose companies are listed

  const companiesOn = (tierId) => companiesOnTier({ assignments }, tierId)
    .map((id) => companies.find((c) => c.id === id) ?? { id, name: id, adminEmail: '' })
  const companyNames = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies])
  const { billingCycle, usage } = tierFilters
  const { type, companyId } = customFilters
  const hasFilters = Boolean(q || status !== 'all' || (isTiersTab ? billingCycle || usage : type || companyId))

  const companyOptions = useMemo(() => {
    const options = new Map()
    for (const tier of tiers) {
      if (tier.kind === 'custom' && tier.companyId) {
        options.set(tier.companyId, companyNames.get(tier.companyId) ?? tier.companyName ?? tier.companyId)
      }
    }
    return [...options].sort((a, b) => a[1].localeCompare(b[1]))
  }, [tiers, companyNames])

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return tiers
      .filter((tier) => tier.kind === (isTiersTab ? 'standard' : 'custom'))
      .filter((tier) => status === 'all' || tier.status === status)
      .filter((tier) => {
        const name = companyNames.get(tier.companyId) ?? tier.companyName ?? tier.companyId ?? ''
        return !term || tier.name.toLowerCase().includes(term) || name.toLowerCase().includes(term)
      })
      .filter((tier) => {
        if (!isTiersTab) {
          return (!type || tier.type === type) && (!companyId || tier.companyId === companyId)
        }
        if (billingCycle && (tier.price === 0 ? 'free' : tier.billingCycle) !== billingCycle) return false
        if (!usage) return true
        const assigned = companiesOnTier({ assignments }, tier.id).length > 0
        return assigned === (usage === 'assigned')
      })
  }, [tiers, isTiersTab, status, q, companyNames, type, companyId, billingCycle, usage, assignments])

  const { perPage } = pagination[tab]
  const page = Math.min(pagination[tab].page, Math.max(1, Math.ceil(rows.length / perPage)))
  const pageRows = rows.slice((page - 1) * perPage, page * perPage)

  const updatePage = (next) => {
    setPagination((current) => ({ ...current, [tab]: { ...current[tab], ...next } }))
  }
  const resetPages = () => {
    setPagination((current) => ({
      tiers: { ...current.tiers, page: 1 },
      custom: { ...current.custom, page: 1 },
    }))
  }
  const updateTabFilters = (next) => {
    const setFilters = isTiersTab ? setTierFilters : setCustomFilters
    setFilters((current) => ({ ...current, ...next }))
    updatePage({ page: 1 })
  }
  const clearFilters = () => {
    if (isTiersTab) setTierFilters(EMPTY_TIER_FILTERS)
    else setCustomFilters(EMPTY_CUSTOM_FILTERS)
    setQ('')
    setStatus('all')
    if (q || status !== 'all') resetPages()
    else updatePage({ page: 1 })
  }

  // The editor stays open with its loader until the save has finished. It closes only on success.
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
  // Flow 7: deactivate, delete and make-default each confirm first. The server re-checks every rule.
  const [deactivating, setDeactivating] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [defaulting, setDefaulting] = useState(null)
  const confirmDeactivate = async () => { const t = deactivating; setDeactivating(null); await setActive(t, false) }
  const confirmDelete = async () => {
    const t = deleting; setDeleting(null)
    const err = await billing.deleteTier(t.id)
    if (err) return toast('error', err)
    toast('success', `${t.name} deleted.`)
  }
  const confirmDefault = async () => {
    const t = defaulting; setDefaulting(null)
    const err = await billing.setDefault(t.id)
    if (err) return toast('error', err)
    toast('success', `${t.name} is now the default tier.`)
  }
  // Standard tier actions: the default tier has no Deactivate or Delete. Delete is shown disabled, with the reason, when the tier has history.
  const tierActions = (t) => {
    const isDefault = t.id === defaultId
    const actions = []
    if (t.status === 'active') {
      if (!isDefault) actions.push({ label: 'Make default', icon: Star, tone: 'primary', onClick: () => setDefaulting(t) })
      if (!isDefault) actions.push({ label: 'Deactivate', icon: Ban, tone: 'negative', onClick: () => setDeactivating(t) })
    } else {
      actions.push({ label: 'Activate', icon: Check, tone: 'positive', onClick: () => setActive(t, true) })
    }
    if (!isDefault) {
      const used = t.companiesEver > 0
      actions.push({ label: 'Delete', icon: Trash2, tone: 'negative', disabled: used, hint: 'This tier has been used by companies and cannot be deleted',
        onClick: () => setDeleting(t) })
    }
    return actions
  }

  const empty = loaded && rows.length === 0

  return (
    <>
      <PageHeader eyebrow={null} title="Subscriptions"
        description="Define the tiers companies can subscribe to, and the limits each one allows."
        actions={isTiersTab && <Button onClick={() => setEditor({ tier: null })} disabled={!loaded}><Plus className="size-4" aria-hidden />Create tier</Button>} />

      <Tabs id="sub-tabs" value={tab} onChange={setTab} className="mb-4" tabs={[{ key: 'tiers', label: 'Tiers', icon: Layers }, { key: 'custom', label: 'Custom tiers', icon: SlidersHorizontal }]} />

      <div {...panelProps('sub-tabs', tab)}>
        <SearchStatusFilters
          searchLabel={isTiersTab ? 'Search tiers' : 'Search tiers or companies'}
          q={q}
          onSearchChange={(value) => { setQ(value); resetPages() }}
          status={status}
          onStatusChange={(value) => { setStatus(value); resetPages() }}
          options={[{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]}
          onClear={hasFilters ? clearFilters : undefined}
        >
          {isTiersTab && (
            <label className={filterLabel}>
              <span>Billing cycle</span>
              <select className={filterControl} value={billingCycle} onChange={(event) => updateTabFilters({ billingCycle: event.target.value })}>
                <option value="">All billing cycles</option>
                <option value="free">Free</option>
                {BILLING_CYCLES.map((cycle) => <option key={cycle} value={cycle}>{cycle}</option>)}
              </select>
            </label>
          )}
          {isTiersTab && (
            <label className={filterLabel}>
              <span>Company usage</span>
              <select className={filterControl} value={usage} onChange={(event) => updateTabFilters({ usage: event.target.value })}>
                <option value="">All usage</option>
                <option value="assigned">Assigned</option>
                <option value="unassigned">Unassigned</option>
              </select>
            </label>
          )}
          {!isTiersTab && (
            <label className={filterLabel}>
              <span>Type</span>
              <select className={filterControl} value={type} onChange={(event) => updateTabFilters({ type: event.target.value })}>
                <option value="">All types</option>
                <option>Custom Limits</option>
                <option>Enterprise License</option>
              </select>
            </label>
          )}
          {!isTiersTab && (
            <label className={filterLabel}>
              <span>Company</span>
              <select className={filterControl} value={companyId} onChange={(event) => updateTabFilters({ companyId: event.target.value })}>
                <option value="">All companies</option>
                {companyOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          )}
        </SearchStatusFilters>

        <TableCard title={isTiersTab ? 'List of tiers' : 'List of custom tiers'} busy={loaded && loading}
          description={isTiersTab ? 'Standard tiers available to every company. Deactivate a tier to hide it from plan dropdowns.' : 'Tiers made for one company. Created from the company’s account page.'}>
          {failed ? (
            <EmptyState icon={TriangleAlert} title="Could not load subscriptions" body={loadError}
              action={<Button variant="secondary" onClick={() => refreshBilling()}><RefreshCw className="size-4" aria-hidden />Try again</Button>} />
          ) : (
          <>
          <div className="relative overflow-x-auto overscroll-x-contain" aria-busy={firstLoad || undefined}>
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
                {firstLoad && <SkeletonRows rows={5} cols={9} />}
                {!firstLoad && pageRows.map((t) => {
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
                            <Avatar name={companyNames.get(t.companyId) ?? t.companyName ?? t.companyId} size="sm" />
                            <div className="min-w-0">
                              <span className="block text-sm font-semibold">{companyNames.get(t.companyId) ?? t.companyName ?? t.companyId}</span>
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
                            extra={tierActions(t)} />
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
            hasFilters
              ? <EmptyState icon={SearchX} title="No tiers match" body="Try a different name or clear the filters." action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>} />
              : <EmptyState icon={Building2} title={isTiersTab ? 'No tiers yet' : 'No custom tiers yet'} body={isTiersTab ? 'Create the first tier to start assigning plans.' : 'Custom tiers appear here once a company has one.'} />
          )}
          {loaded && (
            <TablePagination page={page} perPage={perPage} total={rows.length}
              onPage={(nextPage) => updatePage({ page: nextPage })}
              onPerPage={(nextPerPage) => updatePage({ page: 1, perPage: nextPerPage })} />
          )}
          </>
          )}
        </TableCard>
      </div>

      {/* Deactivate: refused while any company is on the tier (current or scheduled). */}
      <Dialog open={!!deactivating} onClose={() => setDeactivating(null)} size="sm"
        title={deactivating ? (deactivating.companiesNow > 0 ? 'Cannot deactivate this tier' : `Deactivate ${deactivating.name}?`) : ''}
        description={deactivating && deactivating.companiesNow === 0 ? 'It will no longer appear when creating a company or changing a plan.' : undefined}
        footer={deactivating && (deactivating.companiesNow > 0
          ? <>
              <Button variant="secondary" onClick={() => { setViewing(deactivating); setDeactivating(null) }}>View Companies</Button>
              <Button variant="secondary" onClick={() => setDeactivating(null)}>Close</Button>
            </>
          : <>
              <Button variant="secondary" onClick={() => setDeactivating(null)}>Cancel</Button>
              <Button variant="danger" onClick={confirmDeactivate}>Confirm Deactivation</Button>
            </>)}>
        {deactivating && deactivating.companiesNow > 0 && (
          <p role="alert" className="text-sm">This tier is used by {deactivating.companiesNow} {deactivating.companiesNow === 1 ? 'company' : 'companies'} and cannot be deactivated. Move these companies to another plan first.</p>
        )}
      </Dialog>

      <Dialog open={!!defaulting} onClose={() => setDefaulting(null)} size="sm" title={defaulting ? `Make ${defaulting.name} the default?` : ''}
        description="Every new company is given the default tier when it is created."
        footer={<>
          <Button variant="secondary" onClick={() => setDefaulting(null)}>Cancel</Button>
          <Button onClick={confirmDefault}>Make default</Button>
        </>} />

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} size="sm" title={deleting ? `Delete ${deleting.name}?` : ''}
        description="This cannot be undone."
        footer={<>
          <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="danger" onClick={confirmDelete}>Delete</Button>
        </>} />

      {editor && editor.tier?.type === 'Enterprise License' && (
        // Flow 8.6: an enterprise licence is edited here, with its milestones and documents, not as a standard tier.
        <EditLicenseDialog tierId={editor.tier.id} onClose={() => setEditor(null)}
          onSaved={() => toast('success', `${editor.tier.name} saved. Issued invoices are unchanged.`)} />
      )}
      {editor && editor.tier?.type !== 'Enterprise License' && (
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
