import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useStore } from '@/store'
import fluxOneLogo from '@/assets/fluxone-logo.png'
import { Button } from '@/components/ui/Button'
import { PasswordField, TextField } from '@/components/ui/fields'
import { ErrorNote } from '@/components/CompanyDialogs'
import { isEmail } from '@/lib/utils'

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
    <main className="flex min-h-dvh items-center justify-center bg-[linear-gradient(165deg,#f3e8f5_0%,#ebe4f8_45%,#e8eefc_100%)] px-3 py-6 sm:px-4 sm:py-10">
      <section aria-labelledby="login-title" className="w-full max-w-[420px] rounded-2xl border border-white/80 bg-card p-4 shadow-[0_18px_50px_rgba(65,34,131,0.12)] sm:p-8">
        <div className="flex flex-col items-center">
          <div className="size-[min(160px,42vw)] overflow-hidden rounded-full border border-border">
            <img src={fluxOneLogo} alt="FluxOne" width={160} height={160} className="size-full object-contain" draggable={false} />
          </div>
          <h1 id="login-title" className="mt-1 text-center text-xl font-bold tracking-tight sm:text-2xl">FluxOne Login</h1>
          <p className="mt-1 text-center text-sm text-muted-foreground">Sign in to the Super Admin portal</p>
        </div>

        <form onSubmit={submit} noValidate className="mt-6 space-y-4 [&_input]:border-border [&_input]:bg-background [&_input:not([aria-invalid=true])]:shadow-none [&_input:focus-visible]:ring-2 [&_input:focus-visible]:ring-ring">
          <ErrorNote>{serverError}</ErrorNote>
          <TextField id="login-email" label="Email" type="email" autoComplete="username" inputMode="email"
            placeholder="Enter your email" value={f.email} error={errors.email} disabled={busy}
            onChange={(e) => { setF({ ...f, email: e.target.value }); setErrors({ ...errors, email: '' }); setServerError('') }} />
          <PasswordField id="login-password" label="Password" autoComplete="current-password" placeholder="Enter password"
            value={f.password} error={errors.password} disabled={busy}
            onChange={(e) => { setF({ ...f, password: e.target.value }); setErrors({ ...errors, password: '' }); setServerError('') }} />
          <div className="text-right text-sm">
            <Link to="/forgot-password" className="font-medium text-foreground hover:text-primary hover:underline">Forgot Password?</Link>
          </div>
          <Button type="submit" loading={busy}
            className="w-full bg-linear-to-r from-[#8e238f] to-[#412283] text-white shadow-sm enabled:hover:brightness-110">
            {busy ? 'Signing in…' : 'Login'}
          </Button>
        </form>
      </section>
    </main>
  )
}
