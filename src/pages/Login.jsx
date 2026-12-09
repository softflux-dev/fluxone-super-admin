import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, ClipboardCheck, Mail, ShieldCheck } from 'lucide-react'
import { useStore } from '@/store'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/Button'
import { PasswordField, TextField } from '@/components/ui/fields'
import { Reveal } from '@/components/ui/Reveal'
import { ErrorNote } from '@/components/CompanyDialogs'
import { isEmail } from '@/lib/utils'

const POINTS = [
  [Building2, 'Every company is its own tenant', 'Create and manage fully isolated company accounts.'],
  [ShieldCheck, 'Block or restore in one click', 'Suspend access for a whole company, instantly.'],
  [ClipboardCheck, 'Review profile change requests', 'Approve or reject, with a full audit trail.'],
]

export default function Login() {
  const { authed, login } = useStore()
  const navigate = useNavigate()
  const [f, setF] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState('')
  useEffect(() => { document.title = 'Sign in · Flux One Super Admin' }, [])
  if (authed) return <Navigate to="/" replace />

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!isEmail(f.email)) next.email = 'Enter a valid email address, like name@company.com.'
    if (f.password.length < 8) next.password = 'Password must be at least 8 characters.'
    setErrors(next)
    if (Object.keys(next).length) { document.getElementById(next.email ? 'login-email' : 'login-password')?.focus(); return }
    setBusy(true); setServerError('')
    try { await login(f.email.trim(), f.password); navigate('/') }
    catch (err) { setServerError(err.message); setBusy(false); document.getElementById('login-password')?.focus() }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="brand-gradient relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-[420px] rounded-full bg-fuchsia-400/30 blur-3xl motion-safe:animate-[drift_14s_ease-in-out_infinite]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 size-[380px] rounded-full bg-indigo-400/30 blur-3xl motion-safe:animate-[drift_18s_ease-in-out_infinite_reverse]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle,white_1px,transparent_1px)] [background-size:22px_22px]" />
        <Logo light className="relative" />
        <div className="relative max-w-md">
          <Reveal><h1 className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance">One console for every company on Flux One.</h1></Reveal>
          <ul className="mt-10 space-y-5">
            {POINTS.map(([Icon, t, d], i) => (
              <Reveal as="li" key={t} delay={0.15 + i * 0.1} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur"><Icon className="size-5" aria-hidden /></span>
                <span><span className="block font-semibold">{t}</span><span className="text-sm text-white/75">{d}</span></span>
              </Reveal>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/60">© 2026 Software Flux Solution</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10">
        <Reveal className="w-full max-w-[400px]">
          <Logo className="mb-10 lg:hidden" />
          <h2 className="text-[28px] font-semibold tracking-tight">Welcome back</h2>
          <p className="mt-1.5 mb-8 text-sm text-muted-foreground">Sign in to the Super Admin portal.</p>
          <form onSubmit={submit} noValidate className="space-y-5">
            <ErrorNote>{serverError}</ErrorNote>
            <TextField id="login-email" label="Email" type="email" autoComplete="username" inputMode="email" icon={Mail} placeholder="name@company.com" value={f.email} error={errors.email}
              onChange={(e) => { setF({ ...f, email: e.target.value }); setErrors({ ...errors, email: '' }); setServerError('') }} />
            <PasswordField id="login-password" label="Password" autoComplete="current-password" placeholder="Enter your password" value={f.password} error={errors.password}
              onChange={(e) => { setF({ ...f, password: e.target.value }); setErrors({ ...errors, password: '' }); setServerError('') }} />
            <Button type="submit" loading={busy} className="group w-full">
              {busy ? 'Signing in…' : <>Sign in <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden /></>}
            </Button>
          </form>
        </Reveal>
      </main>
    </div>
  )
}
