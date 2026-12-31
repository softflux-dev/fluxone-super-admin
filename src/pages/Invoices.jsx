import { useMemo, useState } from 'react'
import { Ban, BadgeCheck, Bell, FilePlus2, FilterX, Receipt, SearchX, Settings, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { filterControl, filterLabel } from '@/components/shared/DateRangeFields'
import { SearchStatusFilters } from '@/components/shared/SearchStatusFilters'
import { EmptyState, PageHeader, Pagination, SkeletonRows, StatusBadge, Tabs } from '@/components/ui/misc'
import { TableCard, stickyTd, stickyTh, td, th } from '@/components/ui/table'
import { RowActions } from '@/components/shared/RowActions'
import {
  BillingSettingsDialog, CancelInvoiceDialog, InvoiceDetailDialog, ManualInvoiceDialog, MarkPaidDialog, MarkUnpaidDialog,
} from '@/components/subscriptions/InvoiceDialogs'
import { useStore } from '@/store'
import { download } from '@/lib/api'
import { useCompanies } from '@/lib/useCompanies'
import { useBilling, billing, fetchInvoiceDetail } from '@/lib/billingStore'
import { BillingAuditLog } from '@/components/subscriptions/BillingAuditLog'
import { LicensesPanel } from '@/components/subscriptions/LicensesPanel'
import { ScrollText } from 'lucide-react'
import { INVOICE_STATUSES, INVOICE_TYPES, formatMoney } from '@/lib/subscriptions'

const OPEN = ['Unpaid', 'Overdue']
const range = (inv) => (inv.periodFrom ? `${inv.periodFrom} to ${inv.periodTo}` : 'One-time')

export default function InvoicesPage() {
  const [view, setView] = useState('invoices')
  const { toast } = useStore()
  const { invoices, settings, loaded, loading } = useBilling()
  const companies = useCompanies()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [plan, setPlan] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(8)
  const [dialog, setDialog] = useState(null) // { kind, invoice? }

  const companyName = (id) => companies.find((c) => c.id === id)?.name ?? id
  const plans = useMemo(() => [...new Set(invoices.map((i) => i.plan))], [invoices])
  const filtered = status || type || companyId || plan || from || to || q.trim()

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return invoices
      .filter((i) => !status || i.status === status)
      .filter((i) => !type || i.type === type)
      .filter((i) => !companyId || i.companyId === companyId)
      .filter((i) => !plan || i.plan === plan)
      .filter((i) => !from || i.issueDate >= from)
      .filter((i) => !to || i.issueDate <= to)
      .filter((i) => !term || i.id.toLowerCase().includes(term) || companyName(i.companyId).toLowerCase().includes(term))
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
  }, [invoices, companies, q, status, type, companyId, plan, from, to]) // eslint-disable-line react-hooks/exhaustive-deps

  const pageRows = rows.slice((page - 1) * perPage, page * perPage)

  // Summary cards use the billing currency only, so amounts are never added across currencies.
  const open = invoices.filter((i) => OPEN.includes(i.status) && i.currency === settings.billingCurrency)
  const openTotal = open.reduce((sum, i) => sum + i.amount, 0)
  const overdueCount = invoices.filter((i) => i.status === 'Overdue').length

  // Opens the invoice, then loads its emails and history. The list does not carry them.
  const openView = async (inv) => {
    setDialog({ kind: 'view', invoice: inv, loading: true })
    try {
      const full = await fetchInvoiceDetail(inv.uid)
      setDialog((d) => (d?.kind === 'view' && d.invoice.uid === inv.uid ? { ...d, invoice: full, loading: false } : d))
    } catch (e) {
      setDialog((d) => (d?.kind === 'view' && d.invoice.uid === inv.uid ? { ...d, loading: false } : d))
      toast('error', e.message || 'Could not load the invoice emails.')
    }
  }

  const act = async (fn, message) => {
    const err = await fn()
    if (err) return toast('error', err)
    toast('success', message)
    setDialog(null)
  }

  const reset = () => { setQ(''); setStatus(''); setType(''); setCompanyId(''); setPlan(''); setFrom(''); setTo(''); setPage(1) }
  const onFilter = (set) => (v) => { set(v); setPage(1) }

  return (
    <>
      <PageHeader className="mb-6" title="Billing invoices" description="Every billing invoice for every company. Payments are recorded here after the client pays outside the system."
        actions={<>
          <Button variant="secondary" onClick={() => setDialog({ kind: 'settings' })}><Settings className="size-4" aria-hidden />Billing settings</Button>
          <Button onClick={() => setDialog({ kind: 'manual' })}><FilePlus2 className="size-4" aria-hidden />Create invoice</Button>
        </>} />

      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <div className="surface p-4 sm:p-5">
          <p className="text-[13px] text-muted-foreground">Unpaid amount</p>
          <p className="tnum mt-1 text-2xl font-semibold">{formatMoney(openTotal, settings.billingCurrency)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{open.length} open {open.length === 1 ? 'invoice' : 'invoices'} (unpaid and overdue)</p>
        </div>
        <div className="surface p-4 sm:p-5">
          <p className="text-[13px] text-muted-foreground">Overdue invoices</p>
          <p className="tnum mt-1 text-2xl font-semibold">{overdueCount}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Nothing is blocked automatically. Block a company from its account page if needed.</p>
        </div>
      </div>

      {/* Spec §11: billing history lives here, next to the invoices it explains. */}
      <Tabs id="billing" value={view} onChange={setView} className="mb-6" tabs={[{ key: 'invoices', label: 'Invoices', icon: Receipt }, { key: 'audit', label: 'Billing audit log', icon: ScrollText }]} />
      {view === 'audit' ? <BillingAuditLog /> : <>
      <SearchStatusFilters
        searchLabel="Search invoices"
        q={q}
        onSearchChange={onFilter(setQ)}
        status={status}
        onStatusChange={onFilter(setStatus)}
        options={[{ value: '', label: 'All statuses' }, ...INVOICE_STATUSES.map((s) => ({ value: s, label: s }))]}
        range={{ from, to }}
        onDateChange={({ from: nextFrom, to: nextTo }) => { setFrom(nextFrom); setTo(nextTo); setPage(1) }}
        onClear={filtered ? reset : undefined}
      >
        <label className={filterLabel}>
          <span>Type</span>
          <select className={filterControl} value={type} onChange={(e) => onFilter(setType)(e.target.value)}>
            <option value="">All types</option>
            {INVOICE_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label className={filterLabel}>
          <span>Company</span>
          <select className={filterControl} value={companyId} onChange={(e) => onFilter(setCompanyId)(e.target.value)}>
            <option value="">All companies</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className={filterLabel}>
          <span>Plan</span>
          <select className={filterControl} value={plan} onChange={(e) => onFilter(setPlan)(e.target.value)}>
            <option value="">All plans</option>
            {plans.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
      </SearchStatusFilters>

      <TableCard title="List of billing invoices" description="Newest first. Mark as paid, remind or cancel from the row menu." busy={loaded && loading}>
        <div className="relative overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[980px] text-sm">
            <thead><tr>
              <th className={th}>Invoice</th><th className={th}>Company</th><th className={th}>Plan</th><th className={th}>Type</th>
              <th className={th}>Billing period</th><th className={th}>Issue</th><th className={th}>Due</th><th className={th}>Amount</th>
              <th className={th}>Status</th><th className={stickyTh}>Actions</th>
            </tr></thead>
            <tbody>
              {!loaded && <SkeletonRows rows={6} cols={10} />}
              {loaded && pageRows.map((inv) => (
                <tr key={inv.id} className="group border-t border-border/70 transition-colors duration-150 hover:bg-muted">
                  <td className={`${td} font-mono text-xs font-semibold tracking-wide select-all`}>{inv.id}</td>
                  <td className={`${td} text-sm font-semibold`}>{companyName(inv.companyId)}</td>
                  <td className={`${td} text-xs`}>{inv.plan}</td>
                  <td className={td}><span className="rounded-lg bg-muted px-2 py-1 text-xs font-semibold">{inv.type}</span></td>
                  <td className={`${td} text-xs whitespace-nowrap`}>{range(inv)}</td>
                  <td className={`${td} text-xs whitespace-nowrap tnum`}>{inv.issueDate}</td>
                  <td className={`${td} text-xs whitespace-nowrap tnum`}>{inv.dueDate}</td>
                  <td className={`${td} tnum text-sm whitespace-nowrap`}>{formatMoney(inv.amount, inv.currency)}</td>
                  <td className={td}><StatusBadge status={inv.status} /></td>
                  <td className={stickyTd}>
                    <RowActions subject={inv.id}
                      onView={() => openView(inv)}
                      extra={[
                        OPEN.includes(inv.status) && { label: 'Mark as paid', icon: BadgeCheck, tone: 'positive', onClick: () => setDialog({ kind: 'paid', invoice: inv }) },
                        inv.status === 'Paid' && { label: 'Mark as unpaid', icon: Undo2, tone: 'primary', onClick: () => setDialog({ kind: 'unpaid', invoice: inv }) },
                        OPEN.includes(inv.status) && { label: 'Send reminder', icon: Bell, tone: 'primary', onClick: async () => { const err = await billing.sendReminder(inv.id); if (err) toast('error', err); else toast('success', 'Reminder sent to the Company Admin.') } },
                        !['Paid', 'Cancelled'].includes(inv.status) && { label: 'Cancel invoice', icon: Ban, tone: 'negative', onClick: () => setDialog({ kind: 'cancel', invoice: inv }) },
                      ]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loaded && !pageRows.length && (filtered
          ? <EmptyState icon={SearchX} title="No invoices match" body="Try a different search or clear the filters." action={<Button variant="secondary" onClick={reset}><FilterX className="size-4" aria-hidden />Clear filters</Button>} />
          : <EmptyState icon={Receipt} title="No invoices yet" body="Invoices appear here when a paid plan starts." />)}
        <Pagination page={page} perPage={perPage} total={rows.length} onPage={setPage} onPerPage={(n) => { setPerPage(n); setPage(1) }} />
      </TableCard>
      {/* The separately loaded licence panel sits below the invoice table to keep its position stable. */}
      <div className="mt-4 empty:hidden">
        <LicensesPanel />
      </div>
      </>}

      {dialog?.kind === 'view' && <InvoiceDetailDialog invoice={dialog.invoice} loading={dialog.loading} companyName={companyName(dialog.invoice.companyId)} onClose={() => setDialog(null)} onDownload={async () => { try { await download(`/super-admin/billing/invoices/${dialog.invoice.uid}/pdf`, `${dialog.invoice.id}.pdf`) } catch (e) { toast('error', e.message) } }} />}
      {dialog?.kind === 'paid' && <MarkPaidDialog invoice={dialog.invoice} onClose={() => setDialog(null)} onSubmit={(p) => act(async () => (await billing.markPaid(dialog.invoice.id, p)).error, `${dialog.invoice.id} marked as paid.`)} />}
      {dialog?.kind === 'unpaid' && <MarkUnpaidDialog invoice={dialog.invoice} onClose={() => setDialog(null)} onSubmit={(r) => act(() => billing.markUnpaid(dialog.invoice.id, r), `${dialog.invoice.id} is open again.`)} />}
      {dialog?.kind === 'cancel' && <CancelInvoiceDialog invoice={dialog.invoice} onClose={() => setDialog(null)} onSubmit={(r) => act(() => billing.cancelInvoice(dialog.invoice.id, r), `${dialog.invoice.id} cancelled.`)} />}
      {dialog?.kind === 'manual' && <ManualInvoiceDialog companies={companies} onClose={() => setDialog(null)}
        onSubmit={async (f) => { const err = await billing.createManual(f); if (err) return toast('error', err); setDialog(null); toast('success', 'Manual invoice created.') }} />}
      {dialog?.kind === 'settings' && <BillingSettingsDialog settings={settings} onClose={() => setDialog(null)} onSave={(s) => act(() => billing.saveSettings(s), 'Billing settings saved.')} />}
    </>
  )
}
