import { useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { TextField, TextAreaField, SelectField, FieldShell } from '@/components/ui/fields'
import { Plus } from 'lucide-react'
import { billing } from '@/lib/billingStore'
import { api } from '@/lib/api'

const LOGO_MAX_BYTES = 10 * 1024 * 1024
const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// Spec §4.2: Enterprise White-Label License. One-time fee, one invoice on the issue date,
// limits default to unlimited, and the white-label product details are kept with the license.
export const PROVISIONING = ['Not started', 'In progress', 'Live']

const today = () => new Date().toISOString().slice(0, 16)

export function EnterpriseLicenseDialog({ open, onClose, company, onCreated }) {
  const [f, setF] = useState({
    licenseName: `${company.name} Enterprise`, fee: '', issuedAt: today(),
    productName: '', domain: '', brandColour: '#2563eb', environmentNotes: '', provisioning: 'Not started',
  })
  const [errors, setErrors] = useState({})
  const [logo, setLogo] = useState(null)
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })) }

  const submit = async (e) => {
    e.preventDefault()
    const n = {}
    if (!f.licenseName.trim()) n.licenseName = 'Enter a license name.'
    if (!(Number(f.fee) > 0)) n.fee = 'Enter a fee greater than 0.'
    if (!f.issuedAt) n.issuedAt = 'Choose the issue date and time.'
    if (!f.productName.trim()) n.productName = 'Enter the white-label product name.'
    if (f.domain.trim() && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(f.domain.trim())) n.domain = 'Enter a domain such as pos.example.com.'
    if (logo && !LOGO_TYPES.includes(logo.type)) n.logo = 'Use a JPG, PNG or WebP image.'
    if (logo && logo.size > LOGO_MAX_BYTES) n.logo = 'The logo must be 10 MB or smaller.'
    setErrors(n)
    if (Object.keys(n).length) return
    // The logo goes to the backend first, so the license is only created when the upload works.
    let logoUrl = null
    setSaving(true)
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
    const err = await billing.createEnterpriseLicense(company.id, {
      licenseName: f.licenseName.trim(),
      fee: Number(f.fee),
      issuedAt: f.issuedAt.replace('T', ' '),
      productName: f.productName.trim(),
      domain: f.domain.trim(),
      brandColour: f.brandColour,
      environmentNotes: f.environmentNotes.trim(),
      provisioning: f.provisioning,
      logoUrl,
    })
    setSaving(false)
    if (err) return setErrors((x) => ({ ...x, submit: err }))
    onCreated?.(f.licenseName.trim())
    onClose()
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Enterprise license for ${company.name}`}
      description="One-time white-label license. Limits start as unlimited."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="enterprise-form" disabled={saving}>{saving ? 'Saving…' : 'Create and assign'}</Button>
      </>}>
      <form id="enterprise-form" onSubmit={submit} noValidate className="space-y-4">
        <TextField label="License name" required value={f.licenseName} onChange={set('licenseName')} error={errors.licenseName} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="One-time fee (PKR)" required type="number" min="1" value={f.fee} onChange={set('fee')} error={errors.fee} />
          <TextField label="Issue date and time" required type="datetime-local" value={f.issuedAt} onChange={set('issuedAt')} error={errors.issuedAt} />
        </div>
        <fieldset className="space-y-4 rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold">White-label product</legend>
          <TextField label="Product name" required value={f.productName} onChange={set('productName')} error={errors.productName} hint="Shown to the company instead of Flux One." />
          <FieldShell id="enterprise-logo" label="Logo (optional)" error={errors.logo} hint="JPG, PNG or WebP. Max 10 MB. Shown to the company instead of the Flux One logo.">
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
          <TextAreaField label="Environment notes" rows={3} value={f.environmentNotes} onChange={set('environmentNotes')} hint="Hosting or setup notes for the provisioning team." />
        </fieldset>
        <SelectField label="Provisioning status" value={f.provisioning} onChange={set('provisioning')}>
          {PROVISIONING.map((p) => <option key={p} value={p}>{p}</option>)}
        </SelectField>
        {errors.submit ? <p className="text-sm text-red-600">{errors.submit}</p> : null}
      </form>
    </Dialog>
  )
}
