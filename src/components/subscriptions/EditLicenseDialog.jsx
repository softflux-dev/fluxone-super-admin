import { useEffect, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { TextField, TextAreaField, SelectField, FieldShell } from '@/components/ui/fields'
import { Plus } from 'lucide-react'
import { billing } from '@/lib/billingStore'
import { api } from '@/lib/api'
import { toPaisa } from '@/components/subscriptions/LicenseFields'
import { FORM_LIMIT_FIELDS, BRANCH_ROLE_NOTE, withDerivedRoleLimits, formatMoney } from '@/lib/subscriptions'

const DELIVERY = [['', 'Not set'], ['hosting', 'Hosting required'], ['source_code', 'Source code only']]
const LOGO_MAX_BYTES = 10 * 1024 * 1024
const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// The limits in the form shape: unlimited, or a number. Stored limits that are missing count as Unlimited.
const formLimits = (stored = {}) => Object.fromEntries(FORM_LIMIT_FIELDS.map((f) => {
  const l = stored[f.key]
  return [f.key, l && !l.unlimited ? { unlimited: false, value: String(l.value) } : { unlimited: true, value: '' }]
}))

// Edit a live enterprise licence (Flow 8.6). Name, branding, notes, delivery type and limits can change at any time and
// are logged. Changing the fee never touches an issued milestone: the unissued ones are rebalanced, and the last
// unissued milestone is the remainder. Milestone notes can be edited on every milestone.
export function EditLicenseDialog({ tierId, onClose, onSaved }) {
  const [license, setLicense] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [f, setF] = useState(null)
  const [limits, setLimits] = useState(null)
  const [amounts, setAmounts] = useState({})
  const [notes, setNotes] = useState({})
  const [logo, setLogo] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let alive = true
    billing.licenses().then((list) => {
      if (!alive) return
      const found = list.find((l) => l.tierId === tierId)
      if (!found) return setLoadError('This licence was not found.')
      setLicense(found)
      setF({
        licenseName: found.name,
        productName: found.whiteLabel?.productName || '',
        domain: found.whiteLabel?.domain || '',
        brandColour: found.whiteLabel?.brandColour || '#2563eb',
        environmentNotes: found.whiteLabel?.environmentNotes || '',
        deliveryType: found.deliveryType || '',
        fee: String(found.fee),
      })
      setLimits(formLimits(found.limits))
      setAmounts(Object.fromEntries(found.milestones.filter((m) => !m.invoiceId).map((m) => [m.id, String(m.amount)])))
      setNotes(Object.fromEntries(found.milestones.map((m) => [m.id, m.note || ''])))
    }).catch((err) => { if (alive) setLoadError(err.message || 'Could not load the licence.') })
    return () => { alive = false }
  }, [tierId])

  if (loadError) {
    return (
      <Dialog open onClose={onClose} size="md" title="Edit licence">
        <p role="alert" className="text-sm text-red-600">{loadError}</p>
      </Dialog>
    )
  }
  if (!license || !f) {
    return (
      <Dialog open onClose={onClose} size="md" title="Edit licence">
        <p role="status" className="text-sm text-muted-foreground">Loading the licence…</p>
      </Dialog>
    )
  }

  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })) }
  const issued = license.milestones.filter((m) => m.invoiceId)
  const unissued = license.milestones.filter((m) => !m.invoiceId)
  const lastUnissued = unissued[unissued.length - 1] || null
  const issuedPaisa = issued.reduce((sum, m) => sum + toPaisa(m.amount), 0)
  const feePaisa = toPaisa(f.fee)
  const othersPaisa = unissued.slice(0, -1).reduce((sum, m) => sum + toPaisa(amounts[m.id]), 0)
  const lastPaisa = feePaisa - issuedPaisa - othersPaisa
  const feeOk = Number(f.fee) > 0 && feePaisa > issuedPaisa
  const canSave = !saving && feeOk && (!lastUnissued || lastPaisa > 0)

  const submit = async (e) => {
    e.preventDefault()
    const n = {}
    if (!f.licenseName.trim()) n.licenseName = 'Enter a license name.'
    if (!f.productName.trim()) n.productName = 'Enter the white-label product name.'
    if (f.domain.trim() && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(f.domain.trim())) n.domain = 'Enter a domain such as pos.example.com.'
    if (!(Number(f.fee) > 0)) n.fee = 'Enter a fee greater than 0.'
    else if (!feeOk) n.fee = `The issued milestones already total ${formatMoney(issuedPaisa / 100)}. The fee must be more than that.`
    else if (lastUnissued && lastPaisa <= 0) n.fee = `The other milestones leave nothing for ${lastUnissued.name}. Lower their prices.`
    for (const m of unissued.slice(0, -1)) {
      if (!(Number(amounts[m.id]) > 0)) n[`amount-${m.id}`] = `Enter a price above 0 for ${m.name}.`
    }
    const badLimit = FORM_LIMIT_FIELDS.find((x) => !limits[x.key].unlimited && !(Number.isInteger(Number(limits[x.key].value)) && Number(limits[x.key].value) >= 0 && limits[x.key].value !== ''))
    if (badLimit) n.limits = `${badLimit.label} must be a whole number from 0, or Unlimited.`
    if (logo && !LOGO_TYPES.includes(logo.type)) n.logo = 'Use a JPG, PNG or WebP image.'
    if (logo && logo.size > LOGO_MAX_BYTES) n.logo = 'The logo must be 10 MB or smaller.'
    setErrors(n)
    if (Object.keys(n).length) return

    setSaving(true)
    let logoUrl
    if (logo) {
      try {
        const body = new FormData()
        body.append('logo', logo)
        const uploaded = await api.post(`/super-admin/companies/${license.companyId}/white-label-logo`, body)
        logoUrl = uploaded?.logoUrl ?? null
      } catch (err) {
        setSaving(false)
        return setErrors({ logo: err.message || 'Could not upload the logo. Try again.' })
      }
    }
    const err = await billing.updateLicense(tierId, {
      licenseName: f.licenseName.trim(),
      productName: f.productName.trim(),
      domain: f.domain.trim(),
      brandColour: f.brandColour,
      environmentNotes: f.environmentNotes.trim(),
      deliveryType: f.deliveryType || null,
      fee: Number(f.fee),
      limits: withDerivedRoleLimits(Object.fromEntries(FORM_LIMIT_FIELDS.map((x) => [x.key, limits[x.key].unlimited ? { unlimited: true } : { value: Number(limits[x.key].value) }]))),
      amounts: unissued.slice(0, -1).map((m) => ({ id: m.id, amount: Number(amounts[m.id]) })),
      notes: license.milestones.map((m) => ({ id: m.id, note: notes[m.id] || '' })),
      ...(logoUrl !== undefined ? { logoUrl } : {}),
    })
    setSaving(false)
    if (err) return setErrors({ submit: err })
    onSaved?.()
    onClose()
  }

  return (
    <Dialog open onClose={onClose} size="lg" title={`Edit ${license.name}`}
      description={`${license.companyName}. Issued and paid milestones are not changed.`}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" form="edit-licence-form" disabled={!canSave} loading={saving}>Save changes</Button>
      </>}>
      <form id="edit-licence-form" onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="License name" required value={f.licenseName} onChange={set('licenseName')} error={errors.licenseName} />
          <TextField label="License fee (PKR)" required type="number" min="1" step="0.01" value={f.fee} onChange={set('fee')} error={errors.fee} />
          <TextField label="License issue date" value={license.issueDate || ''} readOnly disabled hint="Set when the licence was created." />
          <SelectField label="Delivery type (optional)" value={f.deliveryType} onChange={set('deliveryType')}>
            {DELIVERY.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </SelectField>
        </div>

        <fieldset className="space-y-3 rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Payment milestones</legend>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr><th className="px-3 py-2 font-medium">Milestone</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 text-right font-medium">Amount (PKR)</th><th className="px-3 py-2 font-medium">Note</th></tr>
              </thead>
              <tbody>
                {license.milestones.map((m) => {
                  const editable = !m.invoiceId && m !== lastUnissued
                  return (
                    <tr key={m.id} className="border-t border-border align-top">
                      <td className="px-3 py-2 font-medium">{m.seq}. {m.name}</td>
                      <td className="px-3 py-2 text-muted-foreground">{m.invoiceId ? m.status : 'Not issued'}</td>
                      <td className="px-3 py-2 text-right">
                        {editable ? (
                          <>
                            <input aria-label={`Amount for ${m.name}`} type="number" min="0.01" step="0.01" value={amounts[m.id]}
                              onChange={(e) => { setAmounts((x) => ({ ...x, [m.id]: e.target.value })); setErrors((x) => ({ ...x, [`amount-${m.id}`]: undefined })) }}
                              className="h-9 w-32 rounded-lg border border-border bg-background px-2 text-right tnum" />
                            {errors[`amount-${m.id}`] ? <span className="block text-xs text-red-600">{errors[`amount-${m.id}`]}</span> : null}
                          </>
                        ) : m === lastUnissued ? (
                          <span className="tnum font-semibold" title="The remainder of the fee">{formatMoney(lastPaisa / 100)}</span>
                        ) : (
                          <span className="tnum">{formatMoney(m.amount)}</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <input aria-label={`Note for ${m.name}`} value={notes[m.id] || ''} onChange={(e) => setNotes((x) => ({ ...x, [m.id]: e.target.value }))}
                          className="h-9 w-full min-w-[10rem] rounded-lg border border-border bg-background px-2 text-sm" />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-sm sm:max-w-md">
            <div><dt className="text-xs text-muted-foreground">Issued</dt><dd className="tnum font-semibold">{formatMoney(issuedPaisa / 100)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Unissued</dt><dd className="tnum font-semibold">{formatMoney((feePaisa - issuedPaisa) / 100)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Remaining</dt><dd className={`tnum font-semibold ${lastPaisa === 0 ? '' : 'text-red-600'}`}>{formatMoney(lastPaisa / 100)}</dd></div>
          </dl>
          {errors.fee ? <p className="text-sm text-red-600">{errors.fee}</p> : null}
        </fieldset>

        <fieldset className="space-y-3 rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Limits</legend>
          <p className="text-xs text-muted-foreground">Limits can change at any time. A limit below current use gives the company 48 hours to bring its use within it.</p>
          <p className="text-xs text-muted-foreground">{BRANCH_ROLE_NOTE}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {FORM_LIMIT_FIELDS.map((x) => (
              <div key={x.key} className="flex flex-wrap items-end gap-2">
                <TextField label={x.label} type="number" min="0" step="1" disabled={limits[x.key].unlimited}
                  value={limits[x.key].value} onChange={(e) => setLimits((l) => ({ ...l, [x.key]: { ...l[x.key], value: e.target.value } }))} className="min-w-[8rem] flex-1" />
                <label className="flex h-10 items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-primary" checked={limits[x.key].unlimited}
                    onChange={(e) => setLimits((l) => ({ ...l, [x.key]: { ...l[x.key], unlimited: e.target.checked } }))} />
                  Unlimited
                </label>
              </div>
            ))}
          </div>
          {errors.limits ? <p className="text-sm text-red-600">{errors.limits}</p> : null}
        </fieldset>

        <fieldset className="space-y-4 rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold">White-label product</legend>
          <TextField label="Product name" required value={f.productName} onChange={set('productName')} error={errors.productName} />
          <FieldShell id="edit-licence-logo" label="Logo" error={errors.logo} hint="JPG, PNG or WebP. Max 10 MB. Leave empty to keep the current logo.">
            <div className="flex flex-wrap items-center gap-3">
              <input id="edit-licence-logo" type="file" accept="image/jpeg,image/png,image/webp"
                onChange={(e) => { setLogo(e.target.files?.[0] || null); setErrors((x) => ({ ...x, logo: undefined })) }} className="peer sr-only" />
              <label htmlFor="edit-licence-logo" className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted px-3 text-sm font-semibold hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                <Plus className="size-4" aria-hidden="true" />{logo ? 'Change logo' : 'Replace logo'}
              </label>
              <span className="max-w-full break-all text-xs text-muted-foreground">{logo ? logo.name : (license.whiteLabel?.logoUrl ? 'Current logo kept' : 'No logo')}</span>
            </div>
          </FieldShell>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Domain" value={f.domain} onChange={set('domain')} error={errors.domain} placeholder="pos.example.com" />
            <TextField label="Brand colour" type="color" value={f.brandColour} onChange={set('brandColour')} />
          </div>
          <TextAreaField label="Notes" rows={3} value={f.environmentNotes} onChange={set('environmentNotes')} hint="Printed on the invoices and the licence record." />
        </fieldset>

        {errors.submit ? <p role="alert" className="text-sm text-red-600">{errors.submit}</p> : null}
      </form>
    </Dialog>
  )
}
