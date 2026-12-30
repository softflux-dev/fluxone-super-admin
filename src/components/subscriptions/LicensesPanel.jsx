import { useCallback, useEffect, useState } from 'react'
import { Download, FileText, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { billing } from '@/lib/billingStore'
import { formatMoney } from '@/lib/subscriptions'
import { MilestonePaidDialog, NextMilestoneDialog } from '@/components/subscriptions/LicenseDialogs'
import { EditLicenseDialog } from '@/components/subscriptions/EditLicenseDialog'
import { LicenseBadge } from '@/components/subscriptions/LicenseBadge'

const OPEN = ['unpaid', 'overdue']
const STATUS_LABEL = { scheduled: 'Not issued', unpaid: 'Unpaid', overdue: 'Overdue', paid: 'Paid', cancelled: 'Cancelled' }

function Badge({ tone, children }) {
  const cls = tone === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${cls}`}>{children}</span>
}

// The four licence documents: the contract and NDA sent with the first invoice, and their signed copies.
const LICENCE_DOCS = [
  { kind: 'contract', key: 'contract', label: 'Contract' },
  { kind: 'nda', key: 'nda', label: 'NDA' },
  { kind: 'signed_contract', key: 'signedContract', label: 'Signed contract' },
  { kind: 'signed_nda', key: 'signedNda', label: 'Signed NDA' },
]

// Enterprise licences on the Invoices screen (Flow 8.3). Each milestone is a row with a checkbox: ticking an issued
// milestone records its payment. After a payment, the next send date is asked for.
export function LicensesPanel() {
  const [licenses, setLicenses] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dialog, setDialog] = useState(null)

  const load = useCallback(async () => {
    try {
      setLicenses(await billing.licenses())
      setError('')
    } catch (err) {
      setError(err.message || 'Could not load the licences.')
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Mark-paid answer: if the next milestone needs a send date, ask for it straight away.
  const afterPaid = (license, paidMilestone) => {
    setNotice(`${paidMilestone.name} marked as paid.`)
    load()
    if (license?.needsNextDate && license.nextMilestone) {
      setDialog({ kind: 'next', license, milestone: license.nextMilestone })
    } else if (license?.fullyPaid) {
      setNotice(`${license.name} is fully paid.`)
    }
  }

  const download = async (license, kind) => {
    try {
      await billing.downloadLicenseFile(license.tierId, kind, `${kind.replace('_', '-')}-${license.tierId.slice(0, 8)}.pdf`)
    } catch (err) {
      setError(err.message || 'The file could not be downloaded.')
    }
  }

  if (licenses === null && !error) return <Skeleton className="h-40 w-full" />
  if (!licenses?.length && !error) return null

  return (
    <section className="surface space-y-5 p-5 sm:p-6" aria-labelledby="licences-h">
      <div>
        <h2 id="licences-h" className="text-base font-semibold">Enterprise licences</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">Tick a milestone once its payment is received. Issued and paid milestones cannot be edited.</p>
      </div>
      {notice ? <p role="status" className="rounded-xl bg-muted p-3 text-sm">{notice}</p> : null}
      {error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {licenses?.length === 0 ? <EmptyState icon={FileText} title="No enterprise licences" body="Licences appear here once created for a company." /> : null}
      {/* Flow 8.4: the issue date passed with a milestone unpaid. Nothing is blocked; the Super Admin is told here. */}
      {(licenses || []).filter((l) => l.incompleteAtIssueDate).map((l) => (
        <p key={`alert-${l.tierId}`} role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <span className="font-semibold">{l.name} ({l.companyName}):</span> payment is incomplete at the licence issue date ({l.issueDate}). Nothing is blocked. The Company Admin has been reminded.
        </p>
      ))}

      {(licenses || []).map((license) => {
        const firstPaid = license.milestones[0]?.status === 'paid'
        return (
          <div key={license.tierId} className="space-y-4 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <LicenseBadge name={license.name} companyName={license.companyName} licenceId={license.licenceId}
                issueDate={license.issueDate} productName={license.whiteLabel?.productName} logoUrl={license.whiteLabel?.logoUrl} />
              <div className="flex flex-wrap items-start gap-2">
                {license.fullyPaid ? <Badge tone="success">Fully paid</Badge> : null}
                {license.incompleteAtIssueDate ? <Badge>Payment incomplete at licence issue date</Badge> : null}
                {license.milestones.some((m) => m.status === 'overdue') ? <Badge>Payment overdue</Badge> : null}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Fee {formatMoney(license.fee)} · {license.paidCount} of {license.total} milestones paid</p>

            <div className="flex flex-wrap gap-2 text-sm">
              {LICENCE_DOCS.map((doc) => (
                <Button key={doc.kind} variant="secondary" size="sm" disabled={!license.files?.[doc.key]} onClick={() => download(license, doc.kind)}>
                  <Download className="size-4" aria-hidden="true" />{license.files?.[doc.key] ? doc.label : `${doc.label} not uploaded`}
                </Button>
              ))}
              <Button variant="secondary" size="sm" onClick={() => setDialog({ kind: 'edit', tierId: license.tierId })}>
                <Pencil className="size-4" aria-hidden="true" />Edit licence
              </Button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="w-12 px-3 py-2 font-medium"><span className="sr-only">Paid</span></th>
                    <th className="px-3 py-2 font-medium">Milestone</th>
                    <th className="px-3 py-2 text-right font-medium">Amount</th>
                    <th className="px-3 py-2 font-medium">Send date</th>
                    <th className="px-3 py-2 font-medium">Due</th>
                    <th className="px-3 py-2 font-medium">Invoice</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {license.milestones.map((m) => {
                    const issued = OPEN.includes(m.status)
                    const previousPaid = license.milestones.filter((x) => x.seq < m.seq).every((x) => x.status === 'paid')
                    return (
                      <tr key={m.id} className="border-t border-border">
                        <td className="px-3 py-2">
                          <input type="checkbox" aria-label={`${m.name} paid`} className="size-4 accent-primary"
                            checked={m.status === 'paid'} disabled={!issued}
                            title={issued ? undefined : 'Only an issued milestone can be marked as paid'}
                            onChange={() => setDialog({ kind: 'paid', license, milestone: m })} />
                        </td>
                        <td className="px-3 py-2 font-medium">{m.name}</td>
                        <td className="px-3 py-2 text-right tnum">{formatMoney(m.amount)}</td>
                        <td className="px-3 py-2">
                          {m.sendOn || '—'}
                          {m.status === 'scheduled' && previousPaid ? (
                            <Button variant="secondary" size="sm" className="ml-2" onClick={() => setDialog({ kind: 'next', license, milestone: m })}>Set send date</Button>
                          ) : null}
                        </td>
                        <td className="px-3 py-2">{m.dueDate || '—'}</td>
                        <td className="px-3 py-2">{m.invoiceDisplayId || '—'}</td>
                        <td className="px-3 py-2">{STATUS_LABEL[m.status] || m.status}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {!firstPaid && license.milestones[0]?.status === 'unpaid' ? (
              <p className="text-xs text-muted-foreground">The signed contract and the signed NDA are needed when the first milestone is ticked.</p>
            ) : null}
          </div>
        )
      })}

      {dialog?.kind === 'paid' && (
        <MilestonePaidDialog milestone={dialog.milestone} license={dialog.license} onClose={() => setDialog(null)}
          onDone={(l) => { setDialog(null); afterPaid(l, dialog.milestone) }} />
      )}
      {dialog?.kind === 'edit' && (
        <EditLicenseDialog tierId={dialog.tierId} onClose={() => setDialog(null)} onSaved={() => { setNotice('Licence saved. Limits and details follow the change. Issued invoices are unchanged.'); load() }} />
      )}
      {dialog?.kind === 'next' && (
        <NextMilestoneDialog license={dialog.license} milestone={dialog.milestone} onClose={() => setDialog(null)}
          onDone={() => { setDialog(null); setNotice(`${dialog.milestone.name} scheduled.`); load() }} />
      )}
    </section>
  )
}
