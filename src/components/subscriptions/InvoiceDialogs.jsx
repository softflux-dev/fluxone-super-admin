import { useState } from 'react'
import { Download } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { SelectField, TextAreaField, TextField } from '@/components/ui/fields'
import { StatusBadge } from '@/components/ui/misc'
import { formatMoney } from '@/lib/subscriptions'
import { isEmail } from '@/lib/utils'

const today = () => new Date().toISOString().slice(0, 10)
const dt = (iso) => (iso ? iso.replace('T', ' ').slice(0, 16) : '—')
const range = (inv) => (inv.periodFrom ? `${inv.periodFrom} to ${inv.periodTo}` : 'One-time')

const Row = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 border-b border-border/70 py-2.5 last:border-0">
    <dt className="text-[13px] text-muted-foreground">{label}</dt>
    <dd className="text-right text-sm font-medium break-words">{children}</dd>
  </div>
)

// Read-only detail: line items, payment, notification log, status history.
export function InvoiceDetailDialog({ invoice, companyName, onClose, onDownload, loading = false }) {
  if (!invoice) return null
  return (
    <Dialog open onClose={onClose} size="md" title={`Invoice ${invoice.id}`}
      description={`${companyName} · ${invoice.plan}`}
      footer={<>
        <Button variant="secondary" onClick={onDownload}><Download className="size-4" aria-hidden />Download PDF</Button>
        <Button onClick={onClose}>Close</Button>
      </>}>
      <div className="space-y-6">
        <div className="flex items-center gap-3"><StatusBadge status={invoice.status} /><span className="text-sm text-muted-foreground">{invoice.type}</span></div>
        <dl>
          <Row label="Billing period">{range(invoice)}</Row>
          <Row label="Issue date">{invoice.issueDate}</Row>
          <Row label="Due date">{invoice.dueDate}</Row>
          <Row label="Amount"><span className="tnum">{formatMoney(invoice.amount, invoice.currency)}</span></Row>
          {invoice.status === 'Paid' && <>
            <Row label="Paid on">{invoice.paidAt}</Row>
            <Row label="Method">{invoice.paymentMethod}</Row>
            <Row label="Reference">{invoice.paymentReference || '—'}</Row>
          </>}
          {invoice.status === 'Cancelled' && <Row label="Cancel reason">{invoice.cancelReason}</Row>}
        </dl>

        <section aria-label="Line items">
          <h3 className="mb-2 text-sm font-semibold">Line items</h3>
          <ul className="divide-y divide-border/70 rounded-xl border border-border">
            {invoice.lines.map((l) => (
              <li key={l.description} className="flex justify-between gap-3 px-3.5 py-2.5 text-sm"><span>{l.description}</span><span className="tnum">{formatMoney(l.amount, invoice.currency)}</span></li>
            ))}
          </ul>
        </section>

        <section aria-label="Notification log">
          <h3 className="mb-2 text-sm font-semibold">Emails sent</h3>
          {loading
            ? <p className="text-sm text-muted-foreground">Loading emails…</p>
            : invoice.notifications.length
              ? <ul className="space-y-1.5 text-sm">{invoice.notifications.map((n, i) => (
                <li key={i} className="text-muted-foreground">
                  {n.template} to {n.sentTo}, {n.sentAt}
                  {n.status === 'failed' ? <span className="text-red-600"> · not delivered{n.error ? `: ${n.error}` : ''}</span> : n.status === 'no_recipient' ? <span className="text-red-600"> · no Company Admin to email</span> : null}
                </li>
              ))}</ul>
              : <p className="text-sm text-muted-foreground">No emails sent for this invoice.</p>}
        </section>

        <section aria-label="Status history">
          <h3 className="mb-2 text-sm font-semibold">Status history</h3>
          <ol className="space-y-1.5 text-sm">{invoice.history.map((h, i) => <li key={i} className="text-muted-foreground">{h.at}, {h.by}: {h.from} to {h.to}</li>)}</ol>
        </section>
      </div>
    </Dialog>
  )
}

export function MarkPaidDialog({ invoice, onClose, onSubmit }) {
  const [paidDate, setPaidDate] = useState(today())
  const [method, setMethod] = useState('')
  const [reference, setReference] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const errs = {}
    if (!paidDate) errs.paidDate = 'Choose the paid date.'
    else if (paidDate > today()) errs.paidDate = 'The paid date cannot be in the future.'
    if (!method) errs.method = 'Choose how the client paid.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await onSubmit({ paidDate, method, reference: reference.trim() })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={busy ? () => {} : onClose} size="sm" title="Mark as paid" description={`Record the payment for ${invoice.id}. The client paid outside the system.`}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="mark-paid-form" loading={busy} disabled={busy}>{busy ? 'Saving…' : 'Mark as paid'}</Button>
      </>}>
      <form id="mark-paid-form" onSubmit={submit} noValidate className="grid gap-4">
        <TextField label="Paid date" type="date" required value={paidDate} max={today()} onChange={(e) => setPaidDate(e.target.value)} error={errors.paidDate} />
        <SelectField label="Payment method" required value={method} onChange={(e) => setMethod(e.target.value)} error={errors.method}>
          <option value="">Choose a method</option>
          <option>Cash</option><option>Bank Transfer</option><option>Other</option>
        </SelectField>
        <TextField label="Reference or note" value={reference} onChange={(e) => setReference(e.target.value)} hint="Optional. For example a transfer reference." />
      </form>
    </Dialog>
  )
}

export function CancelInvoiceDialog({ invoice, onClose, onSubmit }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!reason.trim()) return setError('Enter a reason. It is kept in the invoice history.')
    setBusy(true)
    try {
      await onSubmit(reason.trim())
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={busy ? () => {} : onClose} size="sm" title="Cancel invoice" description={`${invoice.id} will be voided and kept for history. This cannot be undone.`}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Keep invoice</Button>
        <Button variant="danger" type="submit" form="cancel-invoice-form" loading={busy} disabled={busy}>{busy ? 'Cancelling…' : 'Cancel invoice'}</Button>
      </>}>
      <form id="cancel-invoice-form" onSubmit={submit} noValidate>
        <TextAreaField label="Reason" required value={reason} onChange={(e) => { setReason(e.target.value); setError('') }} error={error} max={200} />
      </form>
    </Dialog>
  )
}

export function ManualInvoiceDialog({ companies, onClose, onSubmit }) {
  const [f, setF] = useState({ companyId: '', description: '', amount: '', issueDate: today(), dueDate: '', note: '' })
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    if (!f.companyId) errs.companyId = 'Choose a company.'
    if (!f.description.trim()) errs.description = 'Describe what this invoice is for.'
    if (!(Number(f.amount) > 0)) errs.amount = 'Enter an amount above zero.'
    if (!f.issueDate) errs.issueDate = 'Choose an issue date.'
    if (!f.dueDate) errs.dueDate = 'Choose a due date.'
    else if (f.issueDate && f.dueDate < f.issueDate) errs.dueDate = 'The due date cannot be before the issue date.'
    setErrors(errs)
    if (!Object.keys(errs).length) onSubmit({ ...f, amount: Number(f.amount), description: f.description.trim() })
  }
  return (
    <Dialog open onClose={onClose} size="md" title="Create manual invoice" description="For a one-off charge outside the subscription."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="manual-invoice-form">Create invoice</Button>
      </>}>
      <form id="manual-invoice-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Company" required className="sm:col-span-2" value={f.companyId} onChange={set('companyId')} error={errors.companyId}>
          <option value="">Choose a company</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <TextField label="Description" required className="sm:col-span-2" value={f.description} onChange={set('description')} error={errors.description} />
        <TextField label="Amount" required inputMode="decimal" value={f.amount} onChange={set('amount')} error={errors.amount} />
        <span className="hidden sm:block" aria-hidden />
        <TextField label="Issue date" required type="date" value={f.issueDate} onChange={set('issueDate')} error={errors.issueDate} />
        <TextField label="Due date" required type="date" value={f.dueDate} min={f.issueDate} onChange={set('dueDate')} error={errors.dueDate} />
        <TextAreaField label="Note" className="sm:col-span-2" value={f.note} onChange={set('note')} max={200} />
      </form>
    </Dialog>
  )
}

export function BillingSettingsDialog({ settings, onClose, onSave }) {
  const [f, setF] = useState({
    supportEmail: settings.supportEmail,
    supportPhone: settings.supportPhone,
    billingCurrency: settings.billingCurrency,
    paymentTermDays: String(settings.paymentTermDays),
    reminderBeforeDue: settings.reminderBeforeDue.join(', '),
    overdueAfter: settings.overdueAfter.join(', '),
  })
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const nums = (s) => s.split(',').map((x) => x.trim()).filter(Boolean)
  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    if (!isEmail(f.supportEmail)) errs.supportEmail = 'Enter a valid email address.'
    if (!f.supportPhone.trim()) errs.supportPhone = 'Enter a phone number.'
    if (!/^\d+$/.test(f.paymentTermDays) || Number(f.paymentTermDays) < 1) errs.paymentTermDays = 'Enter a whole number of days, 1 or more.'
    const offsets = [...nums(f.reminderBeforeDue), ...nums(f.overdueAfter)]
    if (offsets.some((x) => !/^\d+$/.test(x))) errs.reminderBeforeDue = 'Use whole numbers separated by commas.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSave({
      supportEmail: f.supportEmail.trim(),
      supportPhone: f.supportPhone.trim(),
      billingCurrency: f.billingCurrency,
      paymentTermDays: Number(f.paymentTermDays),
      reminderBeforeDue: nums(f.reminderBeforeDue).map(Number),
      overdueAfter: nums(f.overdueAfter).map(Number),
    })
  }
  return (
    <Dialog open onClose={onClose} size="md" title="Billing settings" description="Shown to Company Admins on the Upgrade popup and used in every billing email.">
      <form id="billing-settings-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2"
        aria-label="Billing settings">
        <TextField label="Support email" required type="email" value={f.supportEmail} onChange={set('supportEmail')} error={errors.supportEmail} />
        <TextField label="Support phone" required value={f.supportPhone} onChange={set('supportPhone')} error={errors.supportPhone} />
        <SelectField label="Billing currency" value={f.billingCurrency} onChange={set('billingCurrency')} hint="Used on every billing invoice.">
          {['PKR', 'USD', 'EUR', 'GBP', 'SAR'].map((c) => <option key={c}>{c}</option>)}
        </SelectField>
        <TextField label="Payment term (days)" required inputMode="numeric" value={f.paymentTermDays} onChange={set('paymentTermDays')} error={errors.paymentTermDays} hint="Days between issue date and due date." />
        <TextField label="Reminders before due (days)" className="sm:col-span-2" value={f.reminderBeforeDue} onChange={set('reminderBeforeDue')} error={errors.reminderBeforeDue} hint="Comma-separated, for example 7, 1." />
        <TextField label="Overdue reminders after due (days)" className="sm:col-span-2" value={f.overdueAfter} onChange={set('overdueAfter')} hint="Comma-separated. Reminders stop after the third." />
      </form>
      <div className="mt-6 flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="billing-settings-form">Save settings</Button>
      </div>
    </Dialog>
  )
}

// Back to Unpaid or Overdue: a reason is mandatory and kept in the history (spec §5.2).
export function MarkUnpaidDialog({ invoice, onClose, onSubmit }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!reason.trim()) return setError('Enter a reason. It is kept in the invoice history.')
    setBusy(true)
    try {
      await onSubmit(reason.trim())
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={busy ? () => {} : onClose} size="sm" title="Mark as unpaid" description={`${invoice.id} goes back to open. The payment details are cleared.`}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Keep as paid</Button>
        <Button type="submit" form="mark-unpaid-form" loading={busy} disabled={busy}>{busy ? 'Saving…' : 'Mark as unpaid'}</Button>
      </>}>
      <form id="mark-unpaid-form" onSubmit={submit} noValidate>
        <TextAreaField label="Reason" required value={reason} onChange={(e) => { setReason(e.target.value); setError('') }} error={error} max={200} />
      </form>
    </Dialog>
  )
}
