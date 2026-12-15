import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, CircleCheck, Lock, Mail, Pencil, RefreshCw, Save, ShieldCheck, UserRound } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/lib/api'
import { ErrorNote } from '@/components/CompanyDialogs'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Avatar, PageHeader, Tabs, panelProps } from '@/components/ui/misc'
import { OtpInput, PasswordField, PhoneField, TextField, parsePhone, phoneError } from '@/components/ui/fields'
import { cn, isEmail } from '@/lib/utils'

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

function EmailDialog({ open, onClose }) {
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

  useEffect(() => { if (open) { setStep('form'); setF({ email: '', again: '', pw: '' }); setErrors({}); setFormError(''); setCode(''); setCodeError(''); setBusy(false) } }, [open])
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

const RULES = [
  ['8+ characters', (p) => p.length >= 8], ['Uppercase letter', (p) => /[A-Z]/.test(p)], ['Lowercase letter', (p) => /[a-z]/.test(p)],
  ['A number', (p) => /\d/.test(p)], ['A symbol', (p) => /[^A-Za-z0-9]/.test(p)],
]

function SecurityTab() {
  const { endSession, toast } = useStore()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')
  const [f, setF] = useState({ cur: '', next: '', again: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const passed = RULES.filter(([, t]) => t(f.next)).length
  const tone = 'bg-primary' // one colour: the filled segments and the word below show the strength
  const word = ['', 'Weak', 'Weak', 'Fair', 'Good', 'Strong'][passed]
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({}) }

  const submit = async (e) => {
    e.preventDefault()
    const n = {}
    if (!f.cur) n.cur = 'Enter your current password.'
    if (passed < 5) n.next = 'Use 8+ characters with upper and lower case letters, a number and a symbol.'
    else if (f.next === f.cur) n.next = 'The new password must be different from your current password.'
    if (f.again !== f.next) n.again = 'The two passwords do not match.'
    setErrors(n)
    const first = ['cur', 'next', 'again'].find((k) => n[k])
    if (first) return document.getElementById(`pw-${first}`)?.focus()
    setBusy(true); setServerError('')
    try {
      await api.post('/super-admin/me/password', { currentPassword: f.cur, newPassword: f.next })
      setDone(true); toast('success', 'Password changed. You have been signed out of all sessions.')
      setTimeout(() => { endSession(); navigate('/login') }, 2200)
    } catch (err) {
      err.status === 400 ? setErrors({ cur: err.message }) : setServerError(err.message)
      if (err.status === 400) document.getElementById('pw-cur')?.focus()
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} noValidate className="surface max-w-xl space-y-5 p-5 sm:p-7">
      <div><h2 className="text-base font-semibold">Change password</h2><p className="mt-0.5 text-sm text-muted-foreground">After changing it, every active session is signed out.</p></div>
      <PasswordField id="pw-cur" label="Current password" required autoComplete="current-password" value={f.cur} error={errors.cur} onChange={set('cur')} disabled={done} />
      <div className="space-y-3">
        <PasswordField id="pw-next" label="New password" required autoComplete="new-password" value={f.next} error={errors.next} onChange={set('next')} disabled={done} />
        <div aria-hidden={!f.next} className={cn('space-y-2.5 transition-opacity duration-200', !f.next && 'opacity-50')}>
          <div className="flex gap-1.5">{RULES.map((_, i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors duration-300', i < passed ? tone : 'bg-zinc-200')} />)}</div>
          <div className="flex items-center justify-between"><span className="text-xs font-semibold" aria-live="polite">{f.next ? `Strength: ${word}` : 'Strength'}</span></div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {RULES.map(([label, t]) => { const ok = t(f.next); return (
              <li key={label} className={cn('flex items-center gap-1.5 text-xs transition-colors duration-200', ok ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                <span className={cn('grid size-4 place-items-center rounded-full transition-colors duration-200', ok ? 'bg-primary text-white' : 'bg-zinc-200')}>{ok && <Check className="size-3" aria-hidden />}</span>{label}
              </li>) })}
          </ul>
        </div>
      </div>
      <PasswordField id="pw-again" label="Re-enter new password" required autoComplete="new-password" value={f.again} error={errors.again} onChange={set('again')} disabled={done} />
      <ErrorNote>{serverError}</ErrorNote>
      <Button type="submit" loading={busy} disabled={done}>{done ? <><Check className="size-4" aria-hidden />Password updated</> : 'Update password'}</Button>
    </form>
  )
}

export default function SettingsPage() {
  const { profile, updateProfile, toast } = useStore()
  const [tab, setTab] = useState('personal')
  const [editing, setEditing] = useState(false)
  const [v, setV] = useState({ name: '', designation: '', phone: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [serverError, setServerError] = useState('')

  const edit = () => { setV({ name: profile.name, designation: profile.designation, phone: profile.phone }); setErrors({}); setServerError(''); setEditing(true) }
  const save = async (e) => {
    e.preventDefault()
    const n = {}
    if (!v.name.trim()) n.name = 'Enter your name.'
    const pe = phoneError(v.phone); if (pe) n.phone = pe
    setErrors(n)
    if (n.name) return document.getElementById('pf-name')?.focus()
    if (n.phone) return document.getElementById('pf-phone')?.focus()
    setBusy(true); setServerError('')
    try {
      updateProfile(await api.patch('/super-admin/me', { name: v.name.trim(), designation: v.designation.trim(), phone: v.phone }))
      setEditing(false); toast('success', 'Profile updated.')
    } catch (err) { setServerError(err.message) }
    finally { setBusy(false) }
  }
  const p = parsePhone(profile.phone)

  return (
    <>
      <PageHeader title="Settings" description="Manage your own profile, email and password." />
      <Tabs id="settings" value={tab} onChange={setTab} className="mb-6" tabs={[{ key: 'personal', label: 'Personal', icon: UserRound }, { key: 'security', label: 'Security', icon: ShieldCheck }]} />
      <div {...panelProps('settings', tab)}>
        {tab === 'personal' ? (
          <section className="surface p-5 sm:p-7" aria-label="Personal details">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <Avatar name={profile.name} src={profile.image} size="lg" />
              <div className="min-w-0 flex-1"><h2 className="text-xl font-semibold tracking-tight">{profile.name}</h2><p className="text-sm text-muted-foreground">{profile.designation} · Super Admin</p></div>
              {!editing && <Button variant="secondary" onClick={edit}><Pencil className="size-4" aria-hidden />Edit</Button>}
            </div>
            <hr className="my-6 border-border" />
            {editing ? (
              <form onSubmit={save} noValidate className="space-y-5">
                <ErrorNote>{serverError}</ErrorNote>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField id="pf-name" data-autofocus label="Name" required value={v.name} error={errors.name} onChange={(e) => { setV({ ...v, name: e.target.value }); setErrors({}) }} />
                  <TextField label="Designation" value={v.designation} onChange={(e) => setV({ ...v, designation: e.target.value })} />
                  <PhoneField id="pf-phone" label="Phone number" value={v.phone} error={errors.phone} onChange={(val) => { setV({ ...v, phone: val }); setErrors({}) }} />
                  <Locked label="Email" value={profile.email} />
                </div>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="secondary" onClick={() => setEditing(false)} disabled={busy}>Cancel</Button><Button type="submit" loading={busy}><Save className="size-4" aria-hidden />Save changes</Button></div>
              </form>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Locked label="Name" value={profile.name} /><Locked label="Designation" value={profile.designation} />
                <Locked label="Phone number" value={profile.phone ? `${p.dial} ${p.national}` : ''} />
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-semibold text-zinc-700">Email</span>
                  <div className="flex h-11 items-center gap-2 rounded-xl bg-muted/70 pr-1.5 pl-3.5 text-sm text-zinc-700"><span className="truncate">{profile.email}</span>
                    <Button size="sm" variant="soft" className="ml-auto" onClick={() => setEmailOpen(true)}><Mail className="size-3.5" aria-hidden />Change</Button></div>
                </div>
              </div>
            )}
          </section>
        ) : <SecurityTab />}
      </div>
      <EmailDialog open={emailOpen} onClose={() => setEmailOpen(false)} />
    </>
  )
}
