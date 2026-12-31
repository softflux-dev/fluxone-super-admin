import { FieldShell } from '@/components/ui/fields'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { SubscriptionTab } from '@/components/PlanSection'
import { motion } from 'motion/react'
import { ArrowLeft, Ban, Briefcase, Building2, CircleCheck, CircleX, Clock, Coins, FileText, History, Info, KeyRound, Layers, Mail, MapPin, Pencil, Phone, Plus, RefreshCw, Save, Send, ShieldCheck, TriangleAlert, Undo2, UserRound } from 'lucide-react'
import { useStore } from '@/store'
import { api, publicAssetUrl, useFetch } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { RequirementsTab } from '@/components/requirements/RequirementsTab'
import { Avatar, EmptyState, SkeletonRows, StatusBadge, Tabs, panelProps } from '@/components/ui/misc'
import { parsePhone } from '@/components/ui/fields'
import { BlockDialog, ErrorNote, ResendLinkDialog, toPayload } from '@/components/CompanyDialogs'
import { CompanyFields, focusFirst, toForm, validate } from '@/components/CompanyFields'
import { cn, fmtDate, formatDateTime } from '@/lib/utils'

const fmtPhone = (p) => { if (!p) return '—'; const x = parsePhone(p); return `${x.dial} ${x.national}` }
const BY = { super_admin: 'Super Admin', company_admin: 'Company Admin' }

// One neutral look for every event; the icon says what happened.
const NEUTRAL = 'bg-muted text-foreground'
const ACTION_STYLE = {
  'Account Created': { icon: Plus, cls: NEUTRAL },
  'Account Blocked': { icon: Ban, cls: NEUTRAL },
  'Account Unblocked': { icon: ShieldCheck, cls: NEUTRAL },
  'Details Updated': { icon: Pencil, cls: NEUTRAL },
  'Set-Password Link Resent': { icon: Send, cls: NEUTRAL },
  'Change Request Submitted': { icon: Send, cls: NEUTRAL },
  'Change Request Cancelled': { icon: Undo2, cls: NEUTRAL },
  'Change Request Approved': { icon: CircleCheck, cls: NEUTRAL },
  'Change Request Rejected': { icon: CircleX, cls: NEUTRAL },
}

function Info2({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"><Icon className="size-4" aria-hidden /></span>
      <div className="min-w-0"><dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</dt><dd className="mt-0.5 text-sm font-medium break-words">{children || '—'}</dd></div>
    </div>
  )
}

// Mounted only while the History tab is open, so it fetches fresh data each time it is shown.
function Timeline({ id }) {
  const { data, error, loading, reload } = useFetch(`/super-admin/companies/${id}/history`)
  if (error) return <ErrorNote>{error.message} <button type="button" onClick={reload} className="ml-2 font-bold underline">Retry</button></ErrorNote>
  if (!data && loading) return <table className="w-full"><tbody><SkeletonRows rows={4} cols={3} /></tbody></table>
  if (!data?.length) return <EmptyState icon={History} title="No history yet" body="Actions on this company will appear here." />
  return (
    <ol className="relative space-y-1">
      <span aria-hidden className="absolute top-3 bottom-3 left-[19px] w-px bg-border" />
      {data.map((h, i) => {
        const s = ACTION_STYLE[h.action] || ACTION_STYLE['Details Updated']
        return (
          <motion.li key={h.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: Math.min(i, 8) * 0.04, ease: 'easeOut' }} className="relative flex gap-4 rounded-2xl p-2 pr-3 transition-colors duration-150 hover:bg-muted/50">
            <span className={cn('relative z-10 grid size-10 shrink-0 place-items-center rounded-full ring-4 ring-white', s.cls)}><s.icon className="size-[18px]" aria-hidden /></span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4"><p className="text-sm font-semibold">{h.action}</p><p className="tnum flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="size-3" aria-hidden />{formatDateTime(h.at)}</p></div>
              <p className="text-xs text-muted-foreground">Done by {BY[h.by] || h.by}</p>
              {h.notes && <p className="mt-1 text-[13px] text-pretty text-zinc-700">{h.notes}</p>}
            </div>
          </motion.li>
        )
      })}
    </ol>
  )
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function useImageDraft() {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function choose(event) {
    const selected = event.target.files?.[0]
    if (!selected) return
    const message = !IMAGE_TYPES.includes(selected.type)
      ? 'Choose a JPEG, PNG, or WebP image.'
      : selected.size > 10 * 1024 * 1024 ? 'Choose an image no larger than 10 MB.' : ''
    setError(message)
    setFile(message ? null : selected)
    if (message) event.target.value = ''
  }

  function reset() {
    setFile(null)
    setError('')
  }

  return { file, preview, error, choose, reset }
}

function CompanyImageField({ id, label, action, draft, busy, children }) {
  return (
    <FieldShell id={id} label={label} error={draft.error} hint="JPEG, PNG, or WebP up to 10 MB.">
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <input id={id} type="file" accept={IMAGE_TYPES.join(',')} onChange={draft.choose} disabled={busy}
          aria-invalid={Boolean(draft.error)} aria-describedby={draft.error ? id + '-err' : id + '-hint'} className="peer sr-only" />
        <label htmlFor={id} className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border bg-muted px-3 text-sm font-semibold hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-not-allowed peer-disabled:opacity-50">{action}</label>
        {draft.file && <span className="max-w-full break-all text-xs text-muted-foreground">{draft.file.name}</span>}
      </div>
    </FieldShell>
  )
}

export default function AccountDetail() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { toast } = useStore()
  const companyPath = `/super-admin/companies/${id}`
  const { data: company, dataPath, error, reload } = useFetch(companyPath)

  const [tab, setTab] = useState(() => (params.get('custom') === '1' ? 'subscription' : 'overview'))
  // Opened from the row menu with ?custom=1: open the custom tier chooser once, then drop the flag from the URL.
  const [chooseCustom, setChooseCustom] = useState(() => params.get('custom') === '1')
  useEffect(() => { if (params.get('custom')) { const p = new URLSearchParams(params); p.delete('custom'); setParams(p, { replace: true }) } }, [params, setParams])
  const [editing, setEditing] = useState(params.get('edit') === '1')
  const [blockTarget, setBlockTarget] = useState(null)
  const [resendTarget, setResendTarget] = useState(null)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [v, setV] = useState(null)
  const adminPhoto = useImageDraft()
  useEffect(() => { document.title = `${company?.name || 'Company'} · Flux One Super Admin` }, [company?.name])
  useEffect(() => {
    if (dataPath === companyPath && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) && /^[A-Z]{3}-CMP-\d{5}$/.test(company?.id)) {
      navigate(`/accounts/${company.id}`, { replace: true })
    }
  }, [company?.id, companyPath, dataPath, id, navigate])
  useEffect(() => { if (params.has('edit')) setParams({}, { replace: true }) }, []) // eslint-disable-line
  // Opened with ?edit=1 (row action): fill the form as soon as the company arrives.
  useEffect(() => { if (company && editing && !v) setV(toForm(company)) }, [company, editing, v])

  if (error && !company) {
    return error.status === 404 || error.status === 422
      ? <EmptyState icon={Building2} title="Company not found" body="This company does not exist or was removed." action={<Button variant="secondary" onClick={() => navigate('/accounts')}>Back to accounts</Button>} />
      : <EmptyState icon={TriangleAlert} title="Could not load this company" body={error.message} action={<Button variant="secondary" onClick={reload}><RefreshCw className="size-4" aria-hidden />Try again</Button>} />
  }
  if (!company) return <div className="space-y-6" aria-busy="true" aria-label="Loading company"><div className="surface h-28 animate-pulse" /><div className="surface h-72 animate-pulse" /></div>

  const current = toForm(company)
  const a = { ...company.admin, name: current.adminName, email: current.adminEmail, phone: current.adminPhone, designation: current.adminDesignation }
  const emailChanged = v && current.adminEmail.trim().toLowerCase() !== v.adminEmail.trim().toLowerCase()
  const blocked = company.status === 'blocked'
  const startEdit = () => { setV(toForm(company)); setErrors({}); setServerError(''); setEditing(true) }
  const cancel = () => { adminPhoto.reset(); setV(null); setErrors({}); setServerError(''); setEditing(false) }

  const save = async (e) => {
    e.preventDefault()
    const found = validate(v)
    setErrors(found)
    if (Object.keys(found).length) return focusFirst(found)
    if (adminPhoto.error) return document.getElementById('company-admin-photo')?.focus()
    setBusy(true); setServerError('')
    try {
      let payload = toPayload(v)
      if (adminPhoto.file) {
        const form = new FormData()
        for (const [key, value] of Object.entries(payload)) form.append(key, value ?? '')
        form.append('adminImage', adminPhoto.file)
        payload = form
      }
      await api.patch(`/super-admin/companies/${company.id}`, payload)
      toast('success', emailChanged ? 'Details updated. Company Admin signed out and both emails notified.' : 'Company details updated.')
      cancel(); setBusy(false); reload()
    } catch (err) {
      setServerError(err.message); setBusy(false)
      document.getElementById('edit-company-error')?.focus()
    }
  }

  return (
    <div className="space-y-6">
      <Link to="/accounts" className="inline-flex items-center gap-1.5 rounded-lg py-1 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden />B2B Accounts
      </Link>

      <header className="surface flex flex-wrap items-center gap-5 p-5 sm:p-6">
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">{company.name}</h1><StatusBadge status={blocked ? 'Blocked' : 'Active'} /></div>
          <p className="mt-1.5 text-sm text-muted-foreground"><span className="rounded-md bg-accent px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-accent-foreground">{company.ref}</span> · {company.industry} · {[company.city, company.country].filter(Boolean).join(', ')} · Created {fmtDate(company.createdAt)}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 xl:w-auto">
          {!editing && tab === 'overview' && <Button variant="secondary" onClick={startEdit}><Pencil className="size-4" aria-hidden />Edit</Button>}
          {a.id && a.email && !company.passwordSet && <Button variant="secondary" onClick={() => setResendTarget(company)}><Send className="size-4" aria-hidden />Resend password link</Button>}
          <Button variant={blocked ? 'success' : 'block'} onClick={() => setBlockTarget(company)}>
            {blocked ? <><ShieldCheck className="size-4" aria-hidden />Unblock</> : <><Ban className="size-4" aria-hidden />Block</>}
          </Button>
        </div>
      </header>

      {blocked && company.blockedReason && (
        <p role="status" className="flex items-start gap-3 rounded-xl bg-muted p-4 text-sm"><Ban className="mt-0.5 size-4 shrink-0" aria-hidden /><span><b>Blocked.</b> {company.blockedReason}</span></p>
      )}

      <Tabs id="detail" value={tab} onChange={setTab} tabs={[{ key: 'overview', label: 'Overview', icon: Building2 }, { key: 'subscription', label: 'Subscription', icon: Layers }, { key: 'requirements', label: 'Requirements', icon: FileText }, { key: 'history', label: 'History', icon: History }]} className="mb-4" />

      <div {...panelProps('detail', tab)}>
        {tab === 'overview' && (editing && v ? (
          <motion.form initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }} onSubmit={save} noValidate className="space-y-6">
            <div id="edit-company-error" tabIndex={-1} className="outline-none"><ErrorNote>{serverError}</ErrorNote></div>
            <div className="surface space-y-5 p-5 sm:p-6">
              <CompanyImageField id="company-admin-photo" label="Company admin photo" action="Choose photo" draft={adminPhoto} busy={busy}>
                <Avatar name={a.name || company.name} src={adminPhoto.preview || publicAssetUrl(a.image)} className="size-14 rounded-full" />
              </CompanyImageField>
              <CompanyFields v={v} onChange={(n) => { setV(n); setErrors({}); setServerError('') }} errors={errors} current={current} disabled={busy} /></div>
            {emailChanged && (
              <p role="status" className="flex items-start gap-3 rounded-xl bg-muted p-4 text-[13px] ring-1 ring-zinc-300 text-pretty">
                <Mail className="mt-0.5 size-4 shrink-0" aria-hidden />
                Changing the login email signs the Company Admin out of every device and emails both the old and new address.
              </p>
            )}
            <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-2 rounded-xl border border-border bg-white p-3 shadow-pop sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={cancel} disabled={busy}>Cancel</Button>
              <Button type="submit" loading={busy}>{!busy && <Save className="size-4" aria-hidden />}{busy ? 'Saving…' : 'Save changes'}</Button>
            </div>
          </motion.form>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="surface p-5 sm:p-6" aria-labelledby="co-h">
              <h2 id="co-h" className="text-base font-semibold">Company</h2>
              <dl className="mt-2 divide-y divide-border/70">
                <Info2 icon={Building2} label="Company name">{company.name}</Info2>
                <Info2 icon={Briefcase} label="Industry">{company.industry}</Info2>
                <Info2 icon={Coins} label="Currency">{company.currency}</Info2>
                <Info2 icon={MapPin} label="Location">{[company.city, company.state, company.country].filter(Boolean).join(', ')}</Info2>
                <Info2 icon={MapPin} label="Address">{company.address}</Info2>
                <Info2 icon={Info} label="Description">{company.description}</Info2>
              </dl>
            </section>
            <section className="surface p-5 sm:p-6" aria-labelledby="ad-h">
              <div className="flex items-center gap-3"><Avatar name={a.name || company.name} src={publicAssetUrl(a.image)} size="sm" /><h2 id="ad-h" className="text-base font-semibold">Company admin</h2></div>
              <dl className="mt-2 divide-y divide-border/70">
                <Info2 icon={UserRound} label="Admin ID"><span className="font-mono text-xs font-semibold tracking-wider">{a.ref || '—'}</span></Info2>
                <Info2 icon={UserRound} label="Name">{a.name}</Info2>
                <Info2 icon={Mail} label="Login email">{a.email}</Info2>
                <Info2 icon={Phone} label="Phone">{fmtPhone(a.phone)}</Info2>
                <Info2 icon={Briefcase} label="Designation">{a.designation}</Info2>
                <Info2 icon={KeyRound} label="Password">
                  {!a.id ? '—' : company.passwordSet ? 'Set by the Company Admin' : <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs font-semibold">Awaiting — set-password link not used yet</span>}
                </Info2>
              </dl>
            </section>
          </div>
        ))}
        {tab === 'subscription' && <SubscriptionTab company={company} chooseOnOpen={chooseCustom} onChooseOpened={() => setChooseCustom(false)} />}
        {tab === 'requirements' && <section className="surface p-5 sm:p-6"><RequirementsTab companyId={id} /></section>}
        {tab === 'history' && <section className="surface p-5 sm:p-6" aria-label="Company history"><Timeline id={id} /></section>}
      </div>

      <BlockDialog company={blockTarget} onClose={() => setBlockTarget(null)} onDone={reload} />
      <ResendLinkDialog company={resendTarget} onClose={() => setResendTarget(null)} onDone={reload} />
    </div>
  )
}
