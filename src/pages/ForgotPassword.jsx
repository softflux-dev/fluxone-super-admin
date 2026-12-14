import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { ErrorNote } from '@/components/CompanyDialogs'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/Button'
import { PasswordField, TextField } from '@/components/ui/fields'
import { api } from '@/lib/api'
import { isEmail } from '@/lib/utils'

const AUTH = '/super-admin/auth'
const titles = {
  request: 'Forgot Password',
  verify: 'Verify OTP',
  reset: 'Reset Password',
  done: 'Password updated',
}
const textButton = 'font-semibold text-primary enabled:hover:underline disabled:opacity-50'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [step, setStep] = useState('request')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [resend, setResend] = useState(null)
  const [remaining, setRemaining] = useState(0)

  useEffect(() => { document.title = 'Forgot Password · Flux One Super Admin' }, [])

  useEffect(() => {
    if (!resend) return
    function tick() {
      const seconds = Math.max(0, Math.ceil((resend.until - Date.now()) / 1000))
      setRemaining(seconds)
      if (seconds === 0) setResend(null)
    }
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [resend])

  useEffect(() => {
    if (step !== 'done') return
    const timer = setTimeout(() => navigate('/login', { replace: true }), 2500)
    return () => clearTimeout(timer)
  }, [step, navigate])

  const address = email.trim().toLowerCase()
  const cooldown = resend?.email === address ? remaining : 0

  async function run(task) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await task()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function sendOtp(event) {
    event.preventDefault()
    if (!isEmail(address)) return setError('Enter a valid email address.')
    if (cooldown) return
    return run(async () => {
      const data = await api.post(`${AUTH}/forgot-password`, { email: address })
      setInfo(data.message)
      setOtp('')
      setRemaining(data.resendAfterSeconds)
      setResend({ email: address, until: Date.now() + data.resendAfterSeconds * 1000 })
      setStep('verify')
    })
  }

  function verifyOtp(event) {
    event.preventDefault()
    if (!/^\d{6}$/.test(otp)) return setError('Enter the 6-digit OTP.')
    return run(async () => {
      const data = await api.post(`${AUTH}/verify-otp`, { email: address, otp })
      setResetToken(data.resetToken)
      setOtp('')
      setStep('reset')
    })
  }

  function submitReset(event) {
    event.preventDefault()
    if (newPassword.length < 8) return setError('Password must be at least 8 characters.')
    if (new TextEncoder().encode(newPassword).length > 72) return setError('Password must be at most 72 bytes.')
    if (newPassword !== confirmPassword) return setError('Passwords do not match.')
    return run(async () => {
      await api.post(`${AUTH}/reset-password`, { resetToken, newPassword, confirmPassword })
      setResetToken('')
      setNewPassword('')
      setConfirmPassword('')
      setStep('done')
    })
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <section className="w-full max-w-[400px]" aria-labelledby="recovery-title">
        <Logo className="mb-8" />
        <h1 id="recovery-title" className="mb-5 text-[28px] font-semibold tracking-tight">{titles[step]}</h1>
        <ErrorNote>{error}</ErrorNote>

        {step === 'request' && (
          <form onSubmit={sendOtp} className="space-y-5" noValidate>
            <TextField id="recovery-email" label="Email" type="email" autoComplete="email" icon={Mail}
              placeholder="name@company.com" value={email} maxLength={190} disabled={busy} autoFocus
              onChange={(event) => { setEmail(event.target.value); setError('') }} />
            {cooldown > 0 ? (
              <Button className="w-full" onClick={() => { setError(''); setStep('verify') }}>Back to OTP</Button>
            ) : (
              <Button className="w-full" type="submit" loading={busy}>Send OTP</Button>
            )}
          </form>
        )}

        {step === 'verify' && (
          <form onSubmit={verifyOtp} className="space-y-5" noValidate>
            <p role="status" className="text-sm text-muted-foreground">{info}</p>
            <TextField id="recovery-otp" label="6-digit OTP" autoComplete="one-time-code" inputMode="numeric"
              value={otp} disabled={busy} autoFocus
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} />
            <Button className="w-full" type="submit" loading={busy}>Verify OTP</Button>
            <div className="flex justify-between gap-3 text-sm">
              <button type="button" className={textButton} disabled={busy}
                onClick={() => { setError(''); setStep('request') }}>Change Email</button>
              <button type="button" className={textButton} disabled={busy || cooldown > 0} onClick={sendOtp}>
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={submitReset} className="space-y-5" noValidate>
            <PasswordField id="recovery-password" label="New Password" hint="Use at least 8 characters."
              autoComplete="new-password" value={newPassword} disabled={busy} autoFocus
              onChange={(event) => setNewPassword(event.target.value)} />
            <PasswordField id="recovery-confirm" label="Confirm Password" autoComplete="new-password"
              value={confirmPassword} disabled={busy} onChange={(event) => setConfirmPassword(event.target.value)} />
            <Button className="w-full" type="submit" loading={busy}>Reset Password</Button>
            <button type="button" className={`text-sm ${textButton}`} disabled={busy} onClick={() => {
              setResetToken('')
              setNewPassword('')
              setConfirmPassword('')
              setError('')
              setStep('verify')
            }}>Request another OTP</button>
          </form>
        )}

        {step === 'done' && (
          <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
            Your password has been reset successfully. Redirecting to login…
          </p>
        )}

        <Link to="/login" className="mt-6 block text-center text-sm font-semibold text-primary hover:underline">
          Back to login
        </Link>
      </section>
    </main>
  )
}
