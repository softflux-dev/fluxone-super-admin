import { useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { TextField, TextAreaField, SelectField, FieldShell } from '@/components/ui/fields'
import { Plus, Trash2 } from 'lucide-react'
import { billing } from '@/lib/billingStore'
import { api } from '@/lib/api'
import { checkPdf, readPdf, PdfField, toPaisa } from '@/components/subscriptions/LicenseFields'
import { formatMoney } from '@/lib/subscriptions'

const LOGO_MAX_BYTES = 10 * 1024 * 1024
const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const DELIVERY = [['', 'Not set'], ['hosting', 'Hosting required'], ['source_code', 'Source code only']]

const tomorrow = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10)
let nextKey = 1
const row = (name = '', amount = '') => ({ key: nextKey++, name, amount, note: '' })

// Enterprise White-Label License (Flow 8.1). The milestones must add up exactly to the fee: Save stays off until
// Remaining is 0. The licence issue date is the end date by which the full amount must be cleared. The contract PDF is
// required and is sent with the first milestone invoice.
export function EnterpriseLicenseDialog({ open, onClose, company, onCreated }) {
  const [f, setF] = useState({
    licenseName: `${company.name} Enterprise License`, fee: '', licenseIssueDate: '',
    productName: '', domain: '', brandColour: '#2563eb', environmentNotes: '', deliveryType: '',
  })
  const [rows, setRows] = useState([row('Licence fee', '')])
  const [contract, setContract] = useState(null)
  const [errors, setErrors] = useState({})
  const [logo, setLogo] = useState(null)
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => {
    const value = e.target.value
    setF((x) => ({ ...x, [k]: value }))
    setErrors((x) => ({ ...x, [k]: undefined }))
    // A single milestone always carries the whole fee.
    if (k === 'fee' && rows.length === 1) setRows([{ ...rows[0], amount: value }])
  }

  const allocated = rows.reduce((sum, r) => sum + toPaisa(r.amount), 0)
  const remaining = toPaisa(f.fee) - allocated
  const milestonesReady = rows.length > 0 && rows.every((r) => r.name.trim() && Number(r.amount) > 0) && Number(f.fee) > 0 && remaining === 0

  const updateRow = (key, patch) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const removeRow = (key) => setRows((list) => (list.length > 1 ? list.filter((r) => r.key !== key) : list))

  const submit = async (e) => {
    e.preventDefault()
    const n = {}
    if (!f.licenseName.trim()) n.licenseName = 'Enter a license name.'
    if (!(Number(f.fee) > 0)) n.fee = 'Enter a fee greater than 0.'
    if (!f.licenseIssueDate) n.licenseIssueDate = 'Choose the licence issue date.'
    else if (f.licenseIssueDate <= new Date().toISOString().slice(0, 10)) n.licenseIssueDate = 'The licence issue date must be after today.'
    if (!milestonesReady) n.milestones = remaining !== 0 ? `Remaining is ${formatMoney(remaining / 100)}. Allocate the full fee before saving.` : 'Name each milestone and give it an amount above 0.'
    if (!f.productName.trim()) n.productName = 'Enter the white-label product name.'
    if (f.domain.trim() && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(f.domain.trim())) n.domain = 'Enter a domain such as pos.example.com.'
    if (logo && !LOGO_TYPES.includes(logo.type)) n.logo = 'Use a JPG, PNG or WebP image.'
    if (logo && logo.size > LOGO_MAX_BYTES) n.logo = 'The logo must be 10 MB or smaller.'
    const pdfError = checkPdf(contract, 'contract')
    if (pdfError) n.contract = pdfError
    setErrors(n)
    if (Object.keys(n).length) return

    setSaving(true)
    // The logo and the contract go up first, so the licence is only created when both uploads work.
    let logoUrl = null
    if (logo) {
      try {
        const body = new FormData()
        body.append('logo', logo)
        const r = await api.post(`/super-admin/companies/${company.id}/white-label-logo`, body)
        logoUrl = r?.logoUrl ?? null
      } catch (err) {
        setSaving(false)
        setErrors((x) => ({ ...x, logo: err.message || 'Could not upload the logo. Try again.' }))
        return
      }
    }
    let contractPdf
    try {
      contractPdf = await readPdf(contract)
    } catch (err) {
      setSaving(false)
      return setErrors((x) => ({ ...x, contract: err.message }))
    }
    const err = await billing.createEnterpriseLicense(company.id, {
      licenseName: f.licenseName.trim(),
      fee: Number(f.fee),
      licenseIssueDate: f.licenseIssueDate,
      milestones: rows.map((r) => ({ name: r.name.trim(), amount: Number(r.amount), note: r.note.trim() })),
      deliveryType: f.deliveryType || null,
      contractPdf,
      productName: f.productName.trim(),
      domain: f.domain.trim(),
      brandColour: f.brandColour,
      environmentNotes: f.environmentNotes.trim(),
      logoUrl,
    })
    setSaving(false)
    if (err) return setErrors((x) => ({ ...x, submit: err }))
    onCreated?.(f.licenseName.trim())
    onClose()
  }

  return (
    <Dialog open={open} onClose={onClose} size="lg" title={`Enterprise license for ${company.name}`}
      description="One-time white-label license. The fee is paid in milestones. The first milestone is invoiced now."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="enterprise-form" disabled={saving}>{saving ? 'Saving…' : 'Create and assign'}</Button>
      </>}>
      <form id="enterprise-form" onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="License name" required value={f.licenseName} onChange={set('licenseName')} error={errors.licenseName} />
          <TextField label="License type" value="One-Time" readOnly disabled hint="Fixed for enterprise licences." />
          <TextField label="License fee (PKR)" required type="number" min="1" step="0.01" value={f.fee} onChange={set('fee')} error={errors.fee} />
          <TextField label="License issue date" required type="date" min={tomorrow()} value={f.licenseIssueDate} onChange={set('licenseIssueDate')}
            error={errors.licenseIssueDate} hint="The date by which the full amount must be cleared." />
        </div>

        <fieldset className="space-y-3 rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Payment milestones</legend>
          <p className="text-xs text-muted-foreground">Split the fee into as many milestones as needed. Each one is invoiced on its own.</p>
          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={r.key} className="grid gap-2 sm:grid-cols-[1fr_9rem_auto]">
                <TextField label={`Milestone ${i + 1} name`} value={r.name} onChange={(e) => updateRow(r.key, { name: e.target.value })} placeholder="Advance" />
                <TextField label="Amount (PKR)" type="number" min="0.01" step="0.01" value={r.amount} onChange={(e) => updateRow(r.key, { amount: e.target.value })} />
                <div className="flex items-end">
                  <Button variant="secondary" size="sm" onClick={() => removeRow(r.key)} disabled={rows.length === 1} aria-label={`Remove milestone ${i + 1}`}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setRows((list) => [...list, row()])}>
            <Plus className="size-4" aria-hidden="true" />Add milestone
          </Button>
          <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm sm:max-w-xs">
            <div><dt className="text-xs text-muted-foreground">Allocated</dt><dd className="tnum font-semibold">{formatMoney(allocated / 100)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Remaining</dt><dd className={`tnum font-semibold ${remaining === 0 ? '' : 'text-red-600'}`}>{formatMoney(remaining / 100)}</dd></div>
          </dl>
          {errors.milestones ? <p className="text-sm text-red-600">{errors.milestones}</p> : null}
        </fieldset>

        <SelectField label="Delivery type (optional)" value={f.deliveryType} onChange={set('deliveryType')}>
          {DELIVERY.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </SelectField>

        <PdfField id="enterprise-contract" label="Contract (PDF)" required file={contract}
          onChange={(file) => { setContract(file); setErrors((x) => ({ ...x, contract: undefined })) }}
          error={errors.contract} hint="Sent to the Company Admin with the first invoice. The signed copy is uploaded when the first milestone is paid." />

        <fieldset className="space-y-4 rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold">White-label product (optional)</legend>
          <TextField label="Product name" required value={f.productName} onChange={set('productName')} error={errors.productName} hint="Shown to the company instead of Flux One." />
          <FieldShell id="enterprise-logo" label="Logo" error={errors.logo} hint="JPG, PNG or WebP. Max 10 MB.">
            <div className="flex flex-wrap items-center gap-3">
              <input id="enterprise-logo" type="file" accept="image/jpeg,image/png,image/webp"
                onChange={(e) => { setLogo(e.target.files?.[0] || null); setErrors((x) => ({ ...x, logo: undefined })) }}
                className="peer sr-only" />
              <label htmlFor="enterprise-logo" className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted px-3 text-sm font-semibold hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                <Plus className="size-4" aria-hidden="true" />
                {logo ? 'Change logo' : 'Upload logo'}
              </label>
              <span className="max-w-full break-all text-xs text-muted-foreground">{logo ? logo.name : 'No file chosen'}</span>
            </div>
          </FieldShell>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Domain" value={f.domain} onChange={set('domain')} error={errors.domain} placeholder="pos.example.com" />
            <TextField label="Brand colour" type="color" value={f.brandColour} onChange={set('brandColour')} />
          </div>
          <TextAreaField label="Notes" rows={3} value={f.environmentNotes} onChange={set('environmentNotes')} hint="Printed on the invoices and the licence record." />
        </fieldset>

        {errors.submit ? <p className="text-sm text-red-600">{errors.submit}</p> : null}
      </form>
    </Dialog>
  )
}
