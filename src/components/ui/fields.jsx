import { useEffect, useId, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronDown, Eye, EyeOff, CircleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DIAL_CODES } from '@/lib/phone'

const control =
  'w-full rounded-xl border border-transparent bg-white text-base sm:text-sm text-foreground shadow-input outline-none transition-[box-shadow,background-color] duration-150 placeholder:text-zinc-400 ' +
  'hover:shadow-[0_0_0_1px_#a1a1aa] focus-visible:shadow-[0_0_0_2px_#8e238f,0_0_0_5px_#8e238f26] disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground read-only:bg-muted/60'
// Invalid fields get a thick dark outline plus the alert icon and message below (no red).
const invalid = 'shadow-[0_0_0_2px_#18181b] hover:shadow-[0_0_0_2px_#18181b] focus-visible:shadow-[0_0_0_2px_#18181b,0_0_0_5px_#18181b26]'

export function FieldShell({ id, label, required, error, hint, children, className, labelExtra }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-[13px] font-semibold text-zinc-700">
            {label}{required && <span className="ml-0.5 text-primary" aria-hidden>*</span>}
          </label>
          {labelExtra}
        </div>
      )}
      {children}
      <AnimatePresence initial={false} mode="popLayout">
        {error ? (
          <motion.p
            key="e" id={`${id}-err`} role="alert"
            initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: 'easeOut' } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className="flex items-start gap-1.5 text-xs font-semibold text-foreground"
          >
            <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />{error}
          </motion.p>
        ) : hint ? (
          <p key="h" id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

const describe = (id, error, hint) => (error ? `${id}-err` : hint ? `${id}-hint` : undefined)

export function TextField({ label, error, hint, required, icon: Icon, className, labelExtra, inputAction, id: idProp, ...props }) {
  const auto = useId(); const id = idProp || auto
  const input = (
    <div className={cn('relative', inputAction && 'min-w-0 flex-1')}>
      {Icon && <Icon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />}
      <input id={id} aria-invalid={!!error} aria-required={required || undefined} aria-describedby={describe(id, error, hint)}
        className={cn(control, 'h-11 px-3.5', Icon && 'pl-10', error && invalid)} {...props} />
    </div>
  )
  return (
    <FieldShell {...{ id, label, required, error, hint, className, labelExtra }}>
      {inputAction ? <div className="flex items-center gap-2">{input}{inputAction}</div> : input}
    </FieldShell>
  )
}

export function TextAreaField({ label, error, hint, required, className, max, value = '', id: idProp, ...props }) {
  const auto = useId(); const id = idProp || auto
  return (
    <FieldShell {...{ id, label, required, error, className, hint: hint || (max ? `${value.length}/${max}` : undefined) }}>
      <textarea id={id} value={value} maxLength={max} rows={3} aria-invalid={!!error} aria-required={required || undefined}
        aria-describedby={describe(id, error, hint || max)} className={cn(control, 'resize-none px-3.5 py-3', error && invalid)} {...props} />
    </FieldShell>
  )
}

// inputAction: a control placed beside the select (e.g. a + button). It lines up with the select, not the hint text.
export function SelectField({ label, error, hint, required, className, children, id: idProp, inputAction, ...props }) {
  const auto = useId(); const id = idProp || auto
  const select = (
    <div className={cn('relative', inputAction && 'min-w-0 flex-1')}>
      <select id={id} aria-invalid={!!error} aria-required={required || undefined} aria-describedby={describe(id, error, hint)}
        className={cn(control, 'h-11 cursor-pointer appearance-none pr-10 pl-3.5 invalid:text-zinc-400', error && invalid)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
    </div>
  )
  return (
    <FieldShell {...{ id, label, required, error, hint, className }}>
      {inputAction ? <div className="flex items-center gap-2">{select}{inputAction}</div> : select}
    </FieldShell>
  )
}

export function PasswordField({ label, error, hint, required, className, id: idProp, ...props }) {
  const auto = useId(); const id = idProp || auto
  const [show, setShow] = useState(false)
  return (
    <FieldShell {...{ id, label, required, error, hint, className }}>
      <div className="relative">
        <input id={id} type={show ? 'text' : 'password'} aria-invalid={!!error} aria-required={required || undefined} aria-describedby={describe(id, error, hint)}
          className={cn(control, 'h-11 pr-12 pl-3.5', error && invalid)} {...props} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
          className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-muted hover:text-foreground">
          {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
    </FieldShell>
  )
}

/* ---------------- Phone with country code (default +92 Pakistan, as in the MVP) ---------------- */
const byLen = [...DIAL_CODES].sort((a, b) => b.code.length - a.code.length)

export function parsePhone(raw) {
  const s = String(raw || '').replace(/[\s()-]/g, '')
  if (!s) return { dial: '+92', national: '' }
  const hit = s.startsWith('+') && byLen.find((c) => s.startsWith(c.code))
  if (hit) return { dial: hit.code, national: s.slice(hit.code.length).replace(/\D/g, '').slice(0, hit.len) }
  return { dial: '+92', national: s.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10) }
}

export const phoneError = (value, required = false) => {
  if (!value) return required ? 'Enter a phone number.' : ''
  const { dial, national } = parsePhone(value)
  const spec = DIAL_CODES.find((c) => c.code === dial)
  if (dial === '+92' && !national.startsWith('3')) return 'Pakistan mobile numbers start with 3, for example 3001234567.'
  if (spec && national.length !== spec.len) return `Enter ${spec.len} digits after ${dial}.`
  return ''
}

export function PhoneField({ label, error, hint, required, value = '', onChange, dialHint, disabled, className, id: idProp, strict = false, ...props }) {
  const auto = useId(); const id = idProp || auto
  const parsed = parsePhone(value)
  const [dial, setDial] = useState(parsed.dial)
  const lastValue = useRef(value)
  useEffect(() => { if (value && value !== lastValue.current) setDial(parsePhone(value).dial); lastValue.current = value }, [value])
  useEffect(() => { if (!value && dialHint) setDial(dialHint) }, [dialHint]) // eslint-disable-line react-hooks/exhaustive-deps
  const spec = DIAL_CODES.find((c) => c.code === dial) || DIAL_CODES[0]
  const national = strict && value ? value.slice(parsed.dial.length) : parsed.national
  const emit = (code, num) => onChange(num ? `${code}${num}` : '')
  const changeDial = (event) => {
    const code = event.target.value
    setDial(code)
    const max = DIAL_CODES.find((entry) => entry.code === code)?.len ?? 15
    emit(code, strict ? national : national.slice(0, max))
  }
  const changeNumber = (event) => {
    const raw = event.target.value
    if (strict) {
      const pasted = byLen.find((entry) => raw.startsWith(entry.code) && raw.length > entry.code.length)
      if (pasted) {
        setDial(pasted.code)
        onChange(raw)
      } else {
        emit(dial, raw)
      }
      return
    }
    if (raw.startsWith('+') || raw.startsWith('00')) {
      const next = parsePhone(raw.replace(/^00/, '+'))
      setDial(next.dial)
      emit(next.dial, next.national)
      return
    }
    emit(dial, raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, spec.len))
  }

  return (
    <FieldShell {...{ id, label, required, error, hint, className }}>
      <div className={cn('flex h-11 overflow-hidden rounded-xl border border-transparent bg-white shadow-input transition-[box-shadow] duration-150 focus-within:shadow-[0_0_0_2px_#8e238f,0_0_0_5px_#8e238f26] hover:shadow-[0_0_0_1px_#a1a1aa]', error && invalid, disabled && 'bg-muted opacity-60')}>
        <div className="relative flex w-[92px] shrink-0 items-center gap-1.5 border-r border-border bg-muted/60 px-3 transition-colors hover:bg-accent/60">
          <span className="text-base leading-none" aria-hidden>{spec.flag}</span>
          <span className="tnum text-sm font-semibold">{spec.code}</span>
          <ChevronDown className="ml-auto size-3.5 text-zinc-400" aria-hidden />
          <select value={dial} disabled={disabled} aria-label="Country code" onChange={changeDial}
            className="absolute inset-0 size-full cursor-pointer opacity-0">
            {DIAL_CODES.map((c) => <option key={c.iso} value={c.code}>{c.flag} {c.name} ({c.code})</option>)}
          </select>
        </div>
        <input id={id} type="tel" inputMode="numeric" autoComplete="tel-national" value={national} disabled={disabled} placeholder={spec.ph}
          aria-invalid={!!error} aria-required={required || undefined} aria-describedby={describe(id, error, hint)}
          onChange={changeNumber}
          className="tnum h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-zinc-400 sm:text-sm" {...props} />
      </div>
    </FieldShell>
  )
}

/* ---------------- 6-box one-time code ---------------- */
export function OtpInput({ value, onChange, error, disabled, length = 6 }) {
  const refs = useRef([])
  const set = (i, ch) => {
    const arr = value.padEnd(length, ' ').split('')
    arr[i] = ch || ' '
    onChange(arr.join('').trimEnd().replace(/ /g, ''))
  }
  return (
    <div className="flex justify-center gap-2 sm:gap-2.5" role="group" aria-label="Verification code">
      {Array.from({ length }, (_, i) => (
        <input
          key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={1}
          value={value[i] || ''} disabled={disabled} aria-label={`Digit ${i + 1} of ${length}`} aria-invalid={!!error}
          onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(-1); set(i, d); if (d) refs.current[i + 1]?.focus() }}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !value[i]) refs.current[i - 1]?.focus(); if (e.key === 'ArrowLeft') refs.current[i - 1]?.focus(); if (e.key === 'ArrowRight') refs.current[i + 1]?.focus() }}
          onPaste={(e) => { e.preventDefault(); const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length); onChange(t); refs.current[Math.min(t.length, length - 1)]?.focus() }}
          className={cn('tnum size-11 rounded-xl border border-transparent bg-white text-center text-xl font-semibold shadow-input outline-none transition-[box-shadow,scale] duration-150 focus-visible:scale-[1.04] focus-visible:shadow-[0_0_0_2px_#8e238f,0_0_0_5px_#8e238f26] disabled:opacity-50 sm:size-12', value[i] && 'bg-accent/50', error && invalid)}
        />
      ))}
    </div>
  )
}
