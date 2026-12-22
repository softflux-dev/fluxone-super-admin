import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { CircleCheck, Lock, Pencil, RefreshCw, Save } from 'lucide-react'
import { useStore } from '@/store'
import { api, publicAssetUrl } from '@/lib/api'
import { ErrorNote } from '@/components/CompanyDialogs'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Avatar, PageHeader } from '@/components/ui/misc'
import { FieldShell, OtpInput, PasswordField, PhoneField, TextField, parsePhone, phoneError } from '@/components/ui/fields'
import { cn, isEmail } from '@/lib/utils'

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_PHOTO_BYTES = 10 * 1024 * 1024

function Locked({ label, value, icon: Icon = Lock }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-zinc-700">{label}</span>
      <div className="flex h-11 items-center justify-between gap-3 rounded-xl bg-muted/70 px-3.5 text-sm text-zinc-700">
        <span className="truncate">{value || '—'}</span><Icon className="size-4 shrink-0 text-zinc-400" aria-label="Locked" role="img" />
      </div>
    </div>
  )
}

function EmailDialog({ open, requestedEmail, onClose }) {
  const { profile, endSession, toast } = useStore()
  const navigate = useNavigate()
  const [step, setStep] = useState('form')
  const [f, setF] = useState({ email: '', again: '', pw: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [left, setLeft] = useState(600)
  const [cool, setCool] = useState(30)
  const [lock, setLock] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (open) { setStep('form'); setF({ email: requestedEmail, again: '', pw: '' }); setErrors({}); setFormError(''); setCode(''); setCodeError(''); setBusy(false) } }, [open, requestedEmail])
  useEffect(() => {
    if (step !== 'otp') return
    const t = setInterval(() => { setLeft((s) => Math.max(0, s - 1)); setCool((s) => Math.max(0, s - 1)); setLock((s) => Math.max(0, s - 1)) }, 1000)
    return () => clearInterval(t)
  }, [step])
  useEffect(() => {
    if (step !== 'done') return
    const t = setTimeout(() => { endSession(); navigate('/login') }, 2600)
    return () => clearTimeout(t)
  }, [step]) // eslint-disable-line

  const requestCode = async () => {
    await api.post('/super-admin/me/email/otp', { email: f.email.trim(), password: f.pw })
    setLeft(600); setCool(30); setCode(''); setCodeError('')
  }
  const sendCode = async (e) => {
    e.preventDefault()
    const n = {}
    const email = f.email.trim().toLowerCase()
    if (!isEmail(email)) n.email = 'Enter a valid email address, like name@company.com.'
    else if (email === profile.email.toLowerCase()) n.email = 'The new email must be different from your current email.'
    if (!n.email && f.again.trim().toLowerCase() !== email) n.again = 'The two email addresses do not match.'
    if (!n.email && !n.again && !f.pw) n.pw = 'Enter your password to continue.'
    setErrors(n); setFormError('')
    const first = ['email', 'again', 'pw'].find((k) => n[k])
    if (first) return document.getElementById(`em-${first === 'email' ? 'new' : first}`)?.focus()
    setBusy(true)
    try { await requestCode(); setStep('otp') }
    catch (err) { err.status === 400 ? setErrors({ pw: err.message }) : setFormError(err.message) }
    finally { setBusy(false) }
  }
  const verify = async (e) => {
    e.preventDefault()
    if (lock > 0) return
    const invalidOtpMessage = 'Invalid or expired OTP. Please request a new code.'
    if (left === 0) return setCodeError(invalidOtpMessage)
    setBusy(true)
    try { await api.post('/super-admin/me/email/verify', { code }); setStep('done') }
    catch (err) {
      setCode('')
      setCodeError([410, 422, 429].includes(err.status) ? invalidOtpMessage : err.message)
      if (err.status === 429) setLock(60)
      if (err.status === 410) setLeft(0)
    } finally { setBusy(false) }
  }
  const resend = async () => {
    try { await requestCode(); toast('info', `A new code was sent to ${f.email.trim()}.`) }
    catch (err) { setCodeError(err.message) }
  }
  const mmss = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`

  return (
    <Dialog open={open} onClose={onClose} busy={busy || step === 'done'} size="sm"
      title={step === 'done' ? 'Email updated' : step === 'otp' ? 'Verify your new email' : 'Change email'}
      description={step === 'form' ? 'You sign in with your email, so we verify the new address first.' : step === 'otp' ? `Enter the 6-digit code sent to ${f.email.trim()}.` : undefined}
      footer={step === 'form' ? <><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" form="em-form" loading={busy}>Send code</Button></>
        : step === 'otp' ? <><Button variant="secondary" onClick={() => setStep('form')} disabled={busy}>Back</Button><Button type="submit" form="otp-form" loading={busy} disabled={code.length < 6 || lock > 0}>Verify &amp; update</Button></> : null}>
      <AnimatePresence mode="wait" initial={false}>
        {step === 'form' && (
          <motion.form key="f" id="em-form" onSubmit={sendCode} noValidate initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8, transition: { duration: 0.12 } }} className="space-y-4 pt-1">
            <TextField label="Current email" value={profile.email} readOnly />
            <TextField id="em-new" data-autofocus label="New email" type="email" required autoComplete="off" value={f.email} error={errors.email} onChange={(e) => { setF({ ...f, email: e.target.value }); setErrors({}) }} />
            <PasswordField id="em-pw" label="Your password" required autoComplete="current-password" value={f.pw} error={errors.pw} onChange={(e) => { setF({ ...f, pw: e.target.value }); setErrors({}); setFormError('') }} />
            <ErrorNote>{formError}</ErrorNote>
            <TextField id="em-again" label="Re-enter new email" type="email" required autoComplete="off" value={f.again} error={errors.again} onChange={(e) => { setF({ ...f, again: e.target.value }); setErrors({}) }} />
          </motion.form>
        )}
        {step === 'otp' && (
          <motion.form key="o" id="otp-form" onSubmit={verify} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8, transition: { duration: 0.12 } }} className="space-y-5 pt-1">
            <OtpInput value={code} onChange={(c) => { setCode(c); setCodeError('') }} error={codeError} disabled={lock > 0 || busy} />
            <p role="alert" className="min-h-5 text-center text-xs font-semibold text-foreground">{codeError}</p>
            <div className="flex items-center justify-between text-[13px]">
              <span className={cn('tnum text-muted-foreground', left === 0 && 'font-semibold text-foreground')}>{left === 0 ? 'Code expired' : <>Expires in <b className="font-semibold text-foreground">{mmss}</b></>}</span>
              <button type="button" onClick={resend} disabled={cool > 0} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-semibold text-primary transition-colors hover:bg-accent disabled:text-muted-foreground disabled:hover:bg-transparent">
                <RefreshCw className="size-3.5" aria-hidden />{cool > 0 ? `Resend in ${cool}s` : 'Resend code'}
              </button>
            </div>
            {lock > 0 && <p className="rounded-xl bg-muted p-3 text-center text-xs font-semibold">Entry locked. Try again in {lock}s.</p>}
          </motion.form>
        )}
        {step === 'done' && (
          <motion.div key="d" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center py-4 text-center">
            <motion.span initial={{ scale: 0.25, opacity: 0, filter: 'blur(4px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', duration: 0.5, bounce: 0 }} className="grid size-16 place-items-center rounded-full bg-muted text-foreground"><CircleCheck className="size-9" aria-hidden /></motion.span>
            <p className="mt-4 font-semibold text-pretty">Email updated. You have been logged out of all sessions.</p>
            <p className="mt-1 text-sm text-muted-foreground text-pretty">Sign in again with <b className="text-foreground">{f.email.trim()}</b>.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </Dialog>
  )
}

export default function SettingsPage() {
  const { profile, updateProfile, toast } = useStore()
  const [editing, setEditing] = useState(false)
  const [v, setV] = useState({ name: '', designation: '', phone: '', email: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [requestedEmail, setRequestedEmail] = useState('')
  const [serverError, setServerError] = useState('')
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState(null)
  const [photoError, setPhotoError] = useState('')

  useEffect(() => {
    if (!photo) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function selectPhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return

    const message = !PHOTO_TYPES.includes(file.type)
      ? 'Choose a JPEG, PNG, or WebP image.'
      : file.size > MAX_PHOTO_BYTES ? 'Choose an image no larger than 10 MB.' : ''
    setPhotoError(message)
    setPhoto(message ? null : file)
    setServerError('')
    if (message) event.target.value = ''
  }

  function closeEdit() {
    setPhoto(null)
    setPhotoError('')
    setEditing(false)
  }

  const edit = () => { setV({ name: profile.name, designation: profile.designation, phone: profile.phone, email: profile.email }); setErrors({}); setServerError(''); setEditing(true) }
  const save = async (e) => {
    e.preventDefault()
    const n = {}
    if (!v.name.trim()) n.name = 'Enter your name.'
    const pe = phoneError(v.phone); if (pe) n.phone = pe
    const email = v.email.trim().toLowerCase()
    const emailChanged = email !== profile.email.trim().toLowerCase()
    if (!isEmail(email)) n.email = 'Enter a valid email address.'
    setErrors(n)
    if (n.name) return document.getElementById('pf-name')?.focus()
    if (n.phone) return document.getElementById('pf-phone')?.focus()
    if (n.email) return document.getElementById('pf-email')?.focus()
    if (photoError) return document.getElementById('pf-image')?.focus()
    setBusy(true); setServerError('')
    try {
      const details = { name: v.name.trim(), designation: v.designation.trim(), phone: v.phone }
      const profileChanged = photo || Object.entries(details).some(([key, value]) => value !== profile[key])
      if (profileChanged) {
        let payload = details
        if (photo) {
          const formData = new FormData()
          for (const [key, value] of Object.entries(details)) formData.append(key, value)
          formData.append('image', photo)
          payload = formData
        }
        updateProfile(await api.patch('/super-admin/me', payload))
        toast('success', 'Profile updated.')
      }
      closeEdit()
      if (emailChanged) setRequestedEmail(email)
    } catch (err) { setServerError(err.message) }
    finally { setBusy(false) }
  }
  const p = parsePhone(profile.phone)

  return (
    <>
      <PageHeader className="mb-6" title="Settings" description="Manage your own profile and email." />
      <section className="surface p-5 sm:p-7" aria-label="Personal details">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {!editing && <Avatar name={profile.name} src={publicAssetUrl(profile.image)} size="lg" />}
          <div className="min-w-0 flex-1"><h2 className="text-xl font-semibold tracking-tight">{profile.name}</h2><p className="text-sm text-muted-foreground">{profile.designation} · Super Admin</p></div>
          {!editing && <Button variant="secondary" onClick={edit}><Pencil className="size-4" aria-hidden />Edit</Button>}
        </div>
        <hr className="my-6 border-border" />
        {editing ? (
          <form onSubmit={save} noValidate className="space-y-5">
            <ErrorNote>{serverError}</ErrorNote>
            <FieldShell id="pf-image" label="Profile photo" error={photoError} hint="JPEG, PNG, or WebP. Up to 10 MB.">
              <div className="flex items-center gap-3">
                <Avatar name={v.name || profile.name} src={preview || publicAssetUrl(profile.image)}
                  className="size-14 shrink-0 rounded-full" />
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <input id="pf-image" type="file" accept={PHOTO_TYPES.join(',')} disabled={busy}
                    aria-invalid={Boolean(photoError)} aria-describedby={photoError ? 'pf-image-err' : 'pf-image-hint'}
                    onChange={selectPhoto} className="peer sr-only" />
                  <label htmlFor="pf-image"
                    className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border bg-muted px-3 text-sm font-semibold hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
                    Choose photo
                  </label>
                  {photo && <span className="max-w-full break-all text-xs text-muted-foreground">{photo.name}</span>}
                </div>
              </div>
            </FieldShell>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField id="pf-name" data-autofocus label="Name" required value={v.name} error={errors.name} onChange={(e) => { setV({ ...v, name: e.target.value }); setErrors({}) }} />
              <TextField label="Designation" value={v.designation} onChange={(e) => setV({ ...v, designation: e.target.value })} />
              <PhoneField id="pf-phone" label="Phone number" value={v.phone} error={errors.phone} onChange={(val) => { setV({ ...v, phone: val }); setErrors({}) }} />
              <TextField id="pf-email" label="Email" type="email" autoComplete="email" required
                value={v.email} error={errors.email} hint="A new email address requires verification."
                onChange={(e) => { setV({ ...v, email: e.target.value }); setErrors({ ...errors, email: '' }) }} />
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="secondary" onClick={closeEdit} disabled={busy}>Cancel</Button><Button type="submit" loading={busy}><Save className="size-4" aria-hidden />Save changes</Button></div>
          </form>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Locked label="Name" value={profile.name} /><Locked label="Designation" value={profile.designation} />
            <Locked label="Phone number" value={profile.phone ? `${p.dial} ${p.national}` : ''} />
            <Locked label="Email" value={profile.email} />
          </div>
        )}
      </section>
      <EmailDialog open={Boolean(requestedEmail)} requestedEmail={requestedEmail} onClose={() => setRequestedEmail('')} />
    </>
  )
}