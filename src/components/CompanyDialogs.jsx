import { useEffect, useRef, useState } from 'react'
import { Ban, Mail, Send, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/lib/api'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { TextAreaField } from '@/components/ui/fields'
import { CompanyFields, emptyForm, focusFirst, fromForm, validate } from '@/components/CompanyFields'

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

export function AddCompanyDialog({ open, onClose, onCreated }) {
  const { toast } = useStore()
  const [v, setV] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setV(emptyForm); setErrors({}); setServerError(''); setBusy(false) } }, [open])

  const change = (next) => {
    setV(next); setServerError('')
    if (Object.keys(errors).length) setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => next[k] === v[k])))
  }
  const submit = async (e) => {
    e.preventDefault()
    const found = validate(v)
    setErrors(found)
    if (Object.keys(found).length) return focusFirst(found)
    setBusy(true); setServerError('')
    try {
      const c = await api.post('/super-admin/companies', toPayload(v))
      toast('success', 'Company account created successfully.')
      onClose(); onCreated?.(c)
    } catch {
      setServerError('Unable to create company. Please try again.')
      setBusy(false)
      document.getElementById('add-company-error')?.focus()
    }
  }

  return (
    <Dialog open={open} onClose={onClose} busy={busy} size="lg" title="Add company" description="Create a new company account and its Company Admin login."
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="add-company" loading={busy}>{busy ? 'Creating…' : 'Create company'}</Button>
      </>}>
      <form id="add-company" onSubmit={submit} noValidate className="space-y-6 pt-1">
        <div id="add-company-error" tabIndex={-1} className="outline-none"><ErrorNote>{serverError}</ErrorNote></div>
        <CompanyFields v={v} onChange={change} errors={errors} disabled={busy} />
        <p className="flex items-start gap-3 rounded-2xl bg-accent/70 p-4 text-[13px] text-accent-foreground text-pretty">
          <Mail className="mt-0.5 size-4 shrink-0" aria-hidden />
          The Company Admin receives a welcome email with a secure link to set their own password. The link is valid for 72 hours. No password is created or shared.
        </p>
      </form>
    </Dialog>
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
        <Button variant={blocking ? 'danger' : 'success'} loading={busy} onClick={confirm}>{blocking ? 'Block company' : 'Restore access'}</Button>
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
