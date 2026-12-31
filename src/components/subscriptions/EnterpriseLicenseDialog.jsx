import { useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { TextField, TextAreaField, SelectField, FieldShell } from '@/components/ui/fields'
import { Eye, Plus, Trash2 } from 'lucide-react'
import { billing } from '@/lib/billingStore'
import { api } from '@/lib/api'
import { checkPdf, readPdf, PdfField, toPaisa, systemTimeZone, timeZones, zonedToIso } from '@/components/subscriptions/LicenseFields'
import { LIMIT_FIELDS, FORM_LIMIT_FIELDS, BRANCH_ROLE_NOTE, withDerivedRoleLimits, formatMoney } from '@/lib/subscriptions'
import { RequirementFields, emptyRequirement } from '@/components/requirements/RequirementFields'
import { encodeFiles, notesHaveContent } from '@/lib/requirements'

const EFFECTIVE = [
  ['next_cycle', 'Next billing cycle'],
  ['immediate', 'Immediate effect'],
  ['chosen', 'Choose start date and time'],
]
const DELIVERY = [['', 'Not set'], ['hosting', 'Hosting required'], ['source_code', 'Source code only']]
const LOGO_MAX_BYTES = 10 * 1024 * 1024
const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const defaultLimits = () => Object.fromEntries(FORM_LIMIT_FIELDS.map((f) => [f.key, { unlimited: true, value: '' }]))
// Two days ahead, as wall-clock time in the system zone (the default time zone in the form).
const nowLocal = () => {
  const d = new Date(Date.now() + 2 * 86400000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const tomorrow = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10)
let nextKey = 1
const row = (name = '', amount = '') => ({ key: nextKey++, name, amount, note: '' })

// Enterprise White-Label License (Flow 8.1, 8.2). The milestones must add up exactly to the fee. The form ends in a
// review step, and nothing is saved until Confirm.
// draft: used by Add Company. Nothing is sent; onDraft receives the licence and is saved with the company.
export function EnterpriseLicenseDialog({ open, onClose, company, onCreated, hasPlan = false, draft = false, onDraft }) {
  const [f, setF] = useState({
    licenseName: `${company.name} Enterprise License`, fee: '', licenseIssueDate: '',
    productName: '', domain: '', brandColour: '#2563eb', environmentNotes: '', deliveryType: '',
  })
  // Existing companies choose when the licence takes effect (Flow 8.2). A company with no plan starts at once.
  const [effectiveFrom, setEffectiveFrom] = useState(hasPlan ? 'next_cycle' : 'immediate')
  const [startLocal, setStartLocal] = useState(nowLocal())
  const [timeZone, setTimeZone] = useState(systemTimeZone())
  const [limits, setLimits] = useState(defaultLimits)
  const setLimit = (key, patch) => setLimits((x) => ({ ...x, [key]: { ...x[key], ...patch } }))
  const [rows, setRows] = useState([row('Licence fee', '')])
  const [contract, setContract] = useState(null)
  const [nda, setNda] = useState(null)
  const [errors, setErrors] = useState({})
  const [logo, setLogo] = useState(null)
  // Requirement notes: only with Add Company (draft). Saved with the company.
  const [req, setReq] = useState(emptyRequirement)
  const [reqError, setReqError] = useState('')
  const [reviewing, setReviewing] = useState(false)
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
  // Live message under the totals: how far the milestones are from the fee.
  const milestoneHint = remaining < 0 ? `The milestones are ${formatMoney(-remaining / 100)} more than the fee. Reduce them.` : remaining > 0 ? `${formatMoney(remaining / 100)} still to allocate.` : null
  const milestonesReady = rows.length > 0 && rows.every((r) => r.name.trim() && Number(r.amount) > 0) && Number(f.fee) > 0 && remaining === 0

  const updateRow = (key, patch) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const removeRow = (key) => setRows((list) => (list.length > 1 ? list.filter((r) => r.key !== key) : list))

  // Every check the server would make that the form can see. Returns the errors by field.
  const validate = () => {
    const n = {}
    if (!f.licenseName.trim()) n.licenseName = 'Enter a license name.'
    if (!(Number(f.fee) > 0)) n.fee = 'Enter a fee greater than 0.'
    if (!f.licenseIssueDate) n.licenseIssueDate = 'Choose the licence issue date.'
    else if (f.licenseIssueDate <= new Date().toISOString().slice(0, 10)) n.licenseIssueDate = 'The licence issue date must be after today.'
    if (!milestonesReady) n.milestones = milestoneHint || 'Name each milestone and give it an amount above 0.'
    if (!f.productName.trim()) n.productName = 'Enter the white-label product name.'
    if (f.domain.trim() && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(f.domain.trim())) n.domain = 'Enter a domain such as pos.example.com.'
    if (logo && !LOGO_TYPES.includes(logo.type)) n.logo = 'Use a JPG, PNG or WebP image.'
    if (logo && logo.size > LOGO_MAX_BYTES) n.logo = 'The logo must be 10 MB or smaller.'
    const pdfError = checkPdf(contract, 'contract')
    if (pdfError) n.contract = pdfError
    const ndaError = checkPdf(nda, 'NDA')
    if (ndaError) n.nda = ndaError
    const badLimit = FORM_LIMIT_FIELDS.find((x) => !limits[x.key].unlimited && !(Number(limits[x.key].value) >= 0 && Number.isInteger(Number(limits[x.key].value)) && limits[x.key].value !== ''))
    if (badLimit) n.limits = `${badLimit.label} must be a whole number from 0, or Unlimited.`
    if (hasPlan && !draft && effectiveFrom === 'chosen') {
      const startsAt = zonedToIso(startLocal, timeZone)
      if (new Date(startsAt).getTime() <= Date.now()) n.startsAt = 'The start date and time must be in the future.'
      else if (f.licenseIssueDate && f.licenseIssueDate <= startsAt.slice(0, 10)) n.licenseIssueDate = 'The licence issue date must be after the start date.'
    }
    return n
  }

  const review = (e) => {
    e.preventDefault()
    const n = validate()
    setErrors(n)
    if (Object.keys(n).length) return
    setReviewing(true)
  }

  // The licence fields the server takes. The contract is read as base64 here.
  const licencePayload = (contractPdf, ndaPdf) => {
    const startsAt = hasPlan && !draft && effectiveFrom === 'chosen' ? zonedToIso(startLocal, timeZone) : null
    return {
      licenseName: f.licenseName.trim(),
      fee: Number(f.fee),
      licenseIssueDate: f.licenseIssueDate,
      milestones: rows.map((r) => ({ name: r.name.trim(), amount: Number(r.amount), note: r.note.trim() })),
      deliveryType: f.deliveryType || null,
      contractPdf,
      ndaPdf,
      limits: withDerivedRoleLimits(Object.fromEntries(FORM_LIMIT_FIELDS.map((x) => [x.key, limits[x.key].unlimited ? { unlimited: true } : { value: Number(limits[x.key].value) }]))),
      effectiveFrom: hasPlan && !draft ? effectiveFrom : 'immediate',
      startsAt,
      productName: f.productName.trim(),
      domain: f.domain.trim(),
      brandColour: f.brandColour,
      environmentNotes: f.environmentNotes.trim(),
    }
  }

  const save = async () => {
    setSaving(true)
    setErrors((x) => ({ ...x, submit: undefined }))
    let contractPdf
    let ndaPdf
    try {
      contractPdf = await readPdf(contract)
      ndaPdf = await readPdf(nda)
    } catch (err) {
      setSaving(false)
      return setErrors((x) => ({ ...x, contract: err.message }))
    }
    const payload = licencePayload(contractPdf, ndaPdf)
    if (draft) {
      // Add Company saves it with the company. The logo goes up after that, as the licence record needs the company.
      let requirement = null
      if (notesHaveContent(req.notes) || req.files.length) {
        try {
          requirement = { type: req.type, title: req.title.trim(), notes: notesHaveContent(req.notes) ? req.notes : '', files: await encodeFiles(req.files) }
        } catch (err) {
          setSaving(false)
          return setReqError(err.message)
        }
      }
      setSaving(false)
      onDraft?.({ ...payload, logo, licenseName: payload.licenseName, requirement })
      onClose()
      return
    }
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
        setReviewing(false)
        setErrors((x) => ({ ...x, logo: err.message || 'Could not upload the logo. Try again.' }))
        return
      }
    }
    const err = await billing.createEnterpriseLicense(company.id, { ...payload, logoUrl })
    setSaving(false)
    if (err) { setReviewing(false); return setErrors((x) => ({ ...x, submit: err })) }
    onCreated?.(f.licenseName.trim())
    onClose()
  }

  const startText = !hasPlan || draft ? 'When the company is created'
    : effectiveFrom === 'next_cycle' ? 'Next billing cycle'
      : effectiveFrom === 'immediate' ? 'Immediately'
        : `${startLocal.replace('T', ' at ')} (${timeZone})`
  const limitsText = (x) => { const l = withDerivedRoleLimits(limits)[x.key]; return l.unlimited ? 'Unlimited' : l.value }
  const contractPreview = () => {
    if (!contract) return
    const url = URL.createObjectURL(contract)
    window.open(url, '_blank', 'noopener')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  if (reviewing) {
    return (
      <Dialog open={open} onClose={onClose} size="lg" title={`Review the licence for ${company.name}`}
        description={draft ? 'Check it. It is saved with the company when you create the company.' : 'Check it. Nothing is saved until you confirm.'}
        footer={<>
          <Button variant="secondary" onClick={() => setReviewing(false)} disabled={saving}>Back</Button>
          <Button onClick={save} loading={saving} disabled={saving}>{draft ? 'Save with company' : 'Confirm and assign'}</Button>
        </>}>
        <div className="space-y-5 text-sm">
          <dl className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
            <div><dt className="text-xs text-muted-foreground">License name</dt><dd className="font-semibold">{f.licenseName}</dd></div>
            <div><dt className="text-xs text-muted-foreground">License type</dt><dd className="font-semibold">One-Time</dd></div>
            <div><dt className="text-xs text-muted-foreground">License fee</dt><dd className="font-semibold tnum">{formatMoney(Number(f.fee))}</dd></div>
            <div><dt className="text-xs text-muted-foreground">License issue date</dt><dd className="font-semibold">{f.licenseIssueDate}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Starts</dt><dd className="font-semibold">{startText}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Delivery</dt><dd className="font-semibold">{DELIVERY.find(([v]) => v === f.deliveryType)?.[1] || 'Not set'}</dd></div>
          </dl>
          <div>
            <p className="mb-2 font-semibold">Payment milestones</p>
            <ol className="divide-y divide-border rounded-xl border border-border">
              {rows.map((r, i) => (
                <li key={r.key} className="flex flex-wrap justify-between gap-2 px-3.5 py-2.5">
                  <span>{i + 1}. {r.name}{r.note.trim() ? <span className="block text-xs text-muted-foreground">{r.note.trim()}</span> : null}</span>
                  <span className="tnum font-semibold">{formatMoney(Number(r.amount))}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-muted-foreground">Only the first milestone is invoiced now. Each later one is scheduled by its send date.</p>
          </div>
          <div>
            <p className="mb-2 font-semibold">Limits</p>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {LIMIT_FIELDS.map((x) => (
                <li key={x.key} className="flex justify-between gap-3"><span className="text-muted-foreground">{x.label}</span><span className="tnum font-semibold">{limitsText(x)}</span></li>
              ))}
            </ul>
          </div>
          <dl className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
            <div><dt className="text-xs text-muted-foreground">Product name</dt><dd className="font-semibold">{f.productName}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Domain</dt><dd className="font-semibold">{f.domain || '—'}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Contract</dt><dd className="font-semibold break-all">{contract?.name}</dd></div>
            <div><dt className="text-xs text-muted-foreground">NDA</dt><dd className="font-semibold break-all">{nda?.name}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Logo</dt><dd className="font-semibold break-all">{logo?.name || 'None'}</dd></div>
          </dl>
          {errors.submit ? <p role="alert" className="text-sm text-red-600">{errors.submit}</p> : null}
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onClose={onClose} size="lg" title={`Enterprise license for ${company.name}`}
      description="One-time white-label license. The fee is paid in milestones. The first milestone is invoiced now."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="enterprise-form" disabled={saving}>Review</Button>
      </>}>
      <form id="enterprise-form" onSubmit={review} noValidate className="space-y-5">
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
              <div key={r.key} className="grid gap-2 sm:grid-cols-[1fr_9rem_1fr_auto] sm:items-start">
                <TextField label={`Milestone ${i + 1} name`} value={r.name} onChange={(e) => updateRow(r.key, { name: e.target.value })} placeholder="Advance" />
                <TextField label="Amount (PKR)" type="number" min="0.01" step="0.01" value={r.amount} onChange={(e) => updateRow(r.key, { amount: e.target.value })} />
                <TextField label={`Milestone ${i + 1} note (optional)`} value={r.note} onChange={(e) => updateRow(r.key, { note: e.target.value })} hint="Kept for the Super Admin." />
                <div className="flex sm:pt-[1.625rem]">
                  <Button variant="secondary" size="sm" className="h-10 px-3" onClick={() => removeRow(r.key)} disabled={rows.length === 1} aria-label={`Remove milestone ${i + 1}`}>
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
            <div><dt className="text-xs text-muted-foreground">Remaining</dt><dd className={`tnum font-semibold ${remaining === 0 ? '' : 'text-red-600'}`}>{formatMoney(Math.max(0, remaining) / 100)}</dd></div>
          </dl>
          {(milestoneHint || errors.milestones) ? <p className="text-sm text-red-600" role="alert">{milestoneHint || errors.milestones}</p> : null}
        </fieldset>

        <fieldset className="space-y-3 rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Limits</legend>
          <p className="text-xs text-muted-foreground">All start as Unlimited. Set a number to limit that item. Enforced once the licence is live.</p>
          <p className="text-xs text-muted-foreground">{BRANCH_ROLE_NOTE}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {FORM_LIMIT_FIELDS.map((x) => (
              <div key={x.key} className="flex flex-wrap items-end gap-2">
                <TextField label={x.label} type="number" min="0" step="1" disabled={limits[x.key].unlimited}
                  value={limits[x.key].value} onChange={(e) => setLimit(x.key, { value: e.target.value })} className="min-w-[8rem] flex-1" />
                <label className="flex h-10 items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-primary" checked={limits[x.key].unlimited}
                    onChange={(e) => setLimit(x.key, { unlimited: e.target.checked })} />
                  Unlimited
                </label>
              </div>
            ))}
          </div>
          {errors.limits ? <p className="text-sm text-red-600">{errors.limits}</p> : null}
        </fieldset>

        {hasPlan && !draft ? (
          <fieldset className="space-y-3 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold">Effective from</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Effective from">
              {EFFECTIVE.map(([v, label]) => (
                <label key={v} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm has-[:checked]:border-primary">
                  <input type="radio" name="effective" value={v} checked={effectiveFrom === v} onChange={() => setEffectiveFrom(v)} className="accent-primary" />
                  {label}
                </label>
              ))}
            </div>
            {effectiveFrom === 'chosen' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label="Start date and time" type="datetime-local" required value={startLocal} onChange={(e) => { setStartLocal(e.target.value); setErrors((x) => ({ ...x, startsAt: undefined })) }} error={errors.startsAt} />
                <SelectField label="Time zone" value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
                  {timeZones().map((z) => <option key={z} value={z}>{z}</option>)}
                </SelectField>
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">
              {effectiveFrom === 'next_cycle' && 'The licence starts at the company\u2019s next billing date. Until then, the current plan stays in force.'}
              {effectiveFrom === 'immediate' && 'The licence starts now and the current plan ends. Nothing already paid is refunded.'}
              {effectiveFrom === 'chosen' && 'The current plan stays in force until the chosen moment. Nothing already paid is refunded.'}
            </p>
          </fieldset>
        ) : null}

        <SelectField label="Delivery type (optional)" value={f.deliveryType} onChange={set('deliveryType')}>
          {DELIVERY.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </SelectField>

        {draft ? (
          <fieldset className="space-y-3 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold">Requirement notes (optional)</legend>
            <p className="text-xs text-muted-foreground">Internal. Only Super Admins see these. They are saved with the company.</p>
            <RequirementFields value={req} onChange={(v) => { setReq(v); setReqError('') }} error={reqError || undefined} />
          </fieldset>
        ) : null}

        <div className="space-y-2">
          <PdfField id="enterprise-contract" label="Contract (PDF)" required file={contract}
            onChange={(file) => { setContract(file); setErrors((x) => ({ ...x, contract: undefined })) }}
            error={errors.contract} hint="Sent to the Company Admin with the first invoice, together with the NDA. The signed contract is uploaded when the first milestone is paid." />
          <PdfField id="enterprise-nda" label="NDA (PDF)" required file={nda}
            onChange={(file) => { setNda(file); setErrors((x) => ({ ...x, nda: undefined })) }}
            error={errors.nda} hint="Sent with the contract on the first invoice. The signed NDA is uploaded when the first milestone is paid." />
          {contract && (
            <Button variant="secondary" size="sm" onClick={contractPreview}><Eye className="size-4" aria-hidden="true" />Preview contract</Button>
          )}
        </div>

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
