import { AccountEmailSendButton, AccountEmailVerification, useAccountEmailVerification } from '@/components/shared/AccountEmailVerification'
import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Ban, Mail, Plus, Send, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useStore } from '@/store'
import { api } from '@/lib/api'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { SelectField, TextAreaField } from '@/components/ui/fields'
import { TierDialog } from '@/components/subscriptions/TierDialog'
import { CreateTierChooser } from '@/components/subscriptions/CreateTierChooser'
import { EnterpriseLicenseDialog } from '@/components/subscriptions/EnterpriseLicenseDialog'
import { activeStandardTiers } from '@/lib/subscriptions'
import { useBilling, billing } from '@/lib/billingStore'
import { CompanyFields, emptyForm, focusFirst, fromForm } from '@/components/CompanyFields'
import { createCompanySchema } from '@/validation/createCompany'

const duplicateEmail = 'An account with this email already exists.'
const duplicateCompany = 'A company with this name already exists.'

// Server/network failure shown inside a form or dialog. role=alert so it is announced.
export function ErrorNote({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="flex items-start gap-3 rounded-xl border border-plum bg-accent p-3.5 text-[13px] font-medium text-foreground text-pretty">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{children}
    </p>
  )
}

// Flat payload the API expects (the form keeps company/admin split for display only).
export const toPayload = (v) => {
  const { company, admin } = fromForm(v)
  return { ...company, adminName: admin.name, adminEmail: admin.email, adminPhone: admin.phone, adminDesignation: admin.designation }
}

// Plan value meaning "create a custom plan for this company on its account page" (D33).
const CUSTOM_PLAN = '__custom__'
// An Enterprise White-Label License drafted here, saved with the company in the same request (Flow 8.1).
const ENTERPRISE_DRAFT = '__enterprise__'

// Uploads the licence logo for a company that was just created, and records it on that company's licence.
// Returns an error message, or null when it is saved.
async function saveLicenceLogo(company, file) {
  try {
    const body = new FormData()
    body.append('logo', file)
    const uploaded = await api.post(`/super-admin/companies/${company.id}/white-label-logo`, body)
    const licence = (await billing.licenses()).find((l) => l.companyName === company.name)
    if (!licence) return 'The licence was not found.'
    return await billing.updateLicense(licence.tierId, { logoUrl: uploaded?.logoUrl ?? null })
  } catch (err) {
    return err.message || 'The logo could not be uploaded.'
  }
}

export function AddCompanyDialog({ open, onClose, onCreated }) {
  const { toast } = useStore()
  const { tiers, defaultId } = useBilling()
  const [planId, setPlanId] = useState(defaultId)
  const [planError, setPlanError] = useState('')
  // The custom plan is drafted here and saved for the company right after it is created (D33).
  const [draftTier, setDraftTier] = useState(null)
  const [customOpen, setCustomOpen] = useState(false)
  const [chooserOpen, setChooserOpen] = useState(false)
  const [enterpriseOpen, setEnterpriseOpen] = useState(false)
  const [draftLicence, setDraftLicence] = useState(null)
  const { watch, setValue, setError, clearErrors, trigger, reset, handleSubmit, formState } = useForm({
    defaultValues: emptyForm,
    resolver: zodResolver(createCompanySchema),
    shouldFocusError: false,
  })
  const v = watch()
  const verification = useAccountEmailVerification({
    open, endpoint: '/super-admin/email-verification',
    data: { name: v.name.trim(), adminEmail: v.adminEmail.trim() },
    email: v.adminEmail, ready: Boolean(v.name.trim()),
  })
  const { errors, isSubmitting: busy, isSubmitted } = formState
  const fieldErrors = Object.fromEntries(Object.entries(errors).map(([key, error]) => [key, error.message]))
  useEffect(() => { if (open) { reset(); setPlanId(defaultId); setPlanError(''); setDraftTier(null); setDraftLicence(null) } }, [open, reset, defaultId])
  useEffect(() => {
    if (open && !busy && (errors.name?.type === 'server' || errors.adminEmail?.type === 'server')) {
      focusFirst({ name: errors.name?.type === 'server', adminEmail: errors.adminEmail?.type === 'server' })
    }
  }, [open, busy, errors.name?.type, errors.adminEmail?.type])

  const change = (next) => {
    const changed = Object.keys(next).filter((key) => next[key] !== v[key])
    for (const key of changed) setValue(key, next[key], { shouldDirty: true })
    clearErrors('root')
    if (isSubmitted) void trigger(changed)
  }
  const submit = handleSubmit(async (data) => {
    if (!planId) { setPlanError('Choose a plan for this company.'); return }
    if (planId === CUSTOM_PLAN && !draftTier) { setPlanError('Create the custom plan with the + button.'); return }
    if (planId === ENTERPRISE_DRAFT && !draftLicence) { setPlanError('Create the enterprise licence with the + button.'); return }
    try {
      if (!verification.id) return
      const enterprise = planId === ENTERPRISE_DRAFT
      // The enterprise licence goes in the same request: the company and its licence are saved together or not at all.
      // Requirement notes (Enterprise only) go with the company in the same request, next to the licence record.
      const licenceAll = enterprise ? (({ logo, ...rest }) => rest)(draftLicence) : null
      const { requirement = null, ...licence } = licenceAll || {}
      const c = await api.post('/super-admin/companies', {
        ...data, emailVerificationId: verification.id, ...(licenceAll ? { enterpriseLicense: licence, requirement } : {}),
      })
      if (c.requirementSkippedFiles?.length) {
        toast('error', 'Company created. Some requirement files were not saved: ' + c.requirementSkippedFiles.map((f) => `${f.name} (${f.reason})`).join('; '))
      }
      const customPlan = planId === CUSTOM_PLAN
      if (enterprise) {
        // The logo is added after the company exists, to the licence record (optional; a failure is reported, not hidden).
        if (draftLicence.logo) {
          const logoErr = await saveLicenceLogo(c, draftLicence.logo)
          if (logoErr) toast('error', 'Company and licence saved, but the logo was not saved: ' + logoErr + ' Add it from the licence.')
        }
      } else if (customPlan) {
        // Now that the company exists, its custom plan is saved and assigned at once.
        // "Assign to this company now" decides whether the plan is assigned; unchecked, the company is created without it.
        const customErr = await billing.createCustomTier(c.id, draftTier, draftTier.assignNow !== false)
        if (customErr) toast('error', 'Company created, but its custom plan was not saved: ' + customErr + ' Add it from the account page.')
      } else {
        const planErr = await billing.assignPlan(c.id, planId) // a paid plan starts at its next billing date
        if (planErr) toast('error', planErr)
      }
      toast('success', 'Company account created successfully.')
      onClose(); onCreated?.(c, { customPlan, enterprise })
    } catch (err) {
      if (err.status === 409 && err.message === duplicateEmail) {
        setError('adminEmail', { type: 'server', message: duplicateEmail })
        return
      }
      if (err.status === 409 && err.code === 'COMPANY_NAME_EXISTS') {
        setError('name', { type: 'server', message: duplicateCompany })
        return
      }
      setError('root.server', { message: err.code === 'ACCOUNT_EMAIL_VERIFICATION' ? err.message : 'Unable to create company. Please try again.' })
      document.getElementById('add-company-error')?.focus()
    }
  }, focusFirst)

  return (
    <>
    <Dialog open={open} onClose={onClose} busy={busy} size="lg" title="Add company" description="Create a new company account and its Company Admin login."
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="add-company" loading={busy} disabled={!verification.id}>{busy ? 'Creating…' : 'Create company'}</Button>
      </>}>
      <form id="add-company" onSubmit={submit} noValidate className="space-y-6 pt-1">
        <div id="add-company-error" tabIndex={-1} className="outline-none"><ErrorNote>{errors.root?.server?.message}</ErrorNote></div>
        <CompanyFields
          v={v} onChange={change} errors={fieldErrors} disabled={busy} creating
          emailAction={<AccountEmailSendButton verification={verification} disabled={busy} />}
          emailVerification={<AccountEmailVerification verification={verification} disabled={busy} />}
        />
        <section aria-label="Plan">
          <SelectField label="Plan" required value={planId} disabled={busy} error={planError}
            onChange={(e) => { setPlanId(e.target.value); setPlanError('') }}
            hint="The default plan is preselected. A custom plan is set up on the company's account right after it is added."
            inputAction={
              <button type="button" onClick={() => setChooserOpen(true)} disabled={busy} aria-label="Create a custom tier for this company" title="Create a custom tier"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-white text-foreground shadow-input transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                <Plus className="size-4" aria-hidden />
              </button>
            }>
            <option value="">Choose a plan</option>
            {activeStandardTiers(tiers).map((t) => <option key={t.id} value={t.id}>{t.name} · {t.price > 0 ? `PKR ${t.price} / ${t.billingCycle}` : 'Free'}</option>)}
            {draftTier && <option value={CUSTOM_PLAN}>{draftTier.name} (custom, saved when the company is created)</option>}
            {draftLicence && <option value={ENTERPRISE_DRAFT}>{draftLicence.licenseName} (enterprise licence, saved with the company)</option>}
            <option value={CUSTOM_PLAN}>Custom plan for this company</option>
          </SelectField>
        </section>
        <p className="flex items-start gap-3 rounded-2xl bg-accent/70 p-4 text-[13px] text-accent-foreground text-pretty">
          <Mail className="mt-0.5 size-4 shrink-0" aria-hidden />
          The Company Admin receives a welcome email with a secure link to set their own password. The link is valid for 72 hours. No password is created or shared.
        </p>
      </form>
    </Dialog>
    <CreateTierChooser open={chooserOpen} onClose={() => setChooserOpen(false)} companyName={v.name.trim()}
      onCustom={() => { setChooserOpen(false); setCustomOpen(true) }}
      onEnterprise={() => { setChooserOpen(false); setEnterpriseOpen(true) }} />
    {customOpen && (
      <TierDialog open onClose={() => setCustomOpen(false)} custom tiers={tiers} companyCount={0}
        title="Create custom plan" description="Only this company can use it. It is assigned when the company is created."
        initial={{ name: '', description: '', price: 0, billingCycle: null, limits: null }}
        onSave={(payload) => { setDraftTier(payload); setPlanId(CUSTOM_PLAN); setPlanError(''); setCustomOpen(false) }} />
    )}
    {enterpriseOpen && (
      <EnterpriseLicenseDialog open draft company={{ name: v.name.trim() || 'Company' }} onClose={() => setEnterpriseOpen(false)}
        onDraft={(licence) => { setDraftLicence(licence); setPlanId(ENTERPRISE_DRAFT); setPlanError('') }} />
    )}
    </>
  )
}

export function BlockDialog({ company: target, onClose, onDone }) {
  const { toast } = useStore()
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const kept = useRef(target)
  if (target) kept.current = target // keep content on screen during the exit animation
  const company = target || kept.current
  const blocking = company?.status !== 'blocked'
  useEffect(() => { setReason(''); setError(''); setBusy(false) }, [target])

  const confirm = async () => {
    setBusy(true); setError('')
    try {
      await api.post(`/super-admin/companies/${company.id}/${blocking ? 'block' : 'unblock'}`, blocking ? { reason: reason.trim() } : {})
      toast('success', blocking ? 'Company has been blocked. All users have lost access.' : 'Company access has been restored.')
      onClose(); onDone?.()
    } catch {
      setError(blocking ? 'Unable to block company. Please try again.' : 'Unable to unblock company. Please try again.')
      setBusy(false)
    }
  }
  return (
    <Dialog open={!!target} onClose={onClose} busy={busy} size="sm" title={blocking ? `Block ${company?.name}?` : `Restore ${company?.name}?`}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant={blocking ? 'block' : 'success'} loading={busy} onClick={confirm}>{blocking ? 'Block company' : 'Restore access'}</Button>
      </>}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-muted p-4 text-sm text-pretty">
          {blocking ? <Ban className="mt-0.5 size-5 shrink-0" aria-hidden /> : <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />}
          {blocking
            ? `Every user of ${company?.name} — Company Admin, Branch Admins, Production Staff, Delivery Staff and Website Manager — is signed out and can't sign in until you restore access.`
            : `Every user of ${company?.name} can sign in again.`}
        </div>
        {blocking && <TextAreaField data-autofocus label="Reason (optional)" value={reason} max={200} placeholder="Recorded in the company history" onChange={(e) => setReason(e.target.value)} />}
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Dialog>
  )
}

export function ResendLinkDialog({ company: target, onClose, onDone }) {
  const { toast } = useStore()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const kept = useRef(target)
  if (target) kept.current = target
  const company = target || kept.current
  useEffect(() => { setError(''); setBusy(false) }, [target])

  const confirm = async () => {
    setBusy(true); setError('')
    try {
      const r = await api.post(`/super-admin/companies/${company.id}/resend-invite`)
      toast('success', `New set-password link sent to ${r.sentTo}. It is valid for ${r.expiresInHours} hours.`)
      onClose(); onDone?.()
    } catch (err) { setError(err.message); setBusy(false) }
  }
  return (
    <Dialog open={!!target} onClose={onClose} busy={busy} size="sm" title="Resend password link?"
      description={company ? `${company.admin.name} · ${company.admin.email}` : ''}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button loading={busy} onClick={confirm} data-autofocus><Send className="size-4" aria-hidden />Send new link</Button>
      </>}>
      <div className="space-y-4">
        <p className="rounded-2xl bg-accent/70 p-4 text-sm text-accent-foreground text-pretty">A new link is emailed to the Company Admin and is valid for 72 hours. Any earlier link stops working.</p>
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Dialog>
  )
}
