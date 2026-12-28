import { Building2, UserRound } from 'lucide-react'
import { COUNTRIES, CURRENCIES, CURRENCY_BY_COUNTRY, INDUSTRIES } from '@/lib/data'
import { PhoneField, SelectField, TextAreaField, TextField, phoneError } from '@/components/ui/fields'
import { isEmail } from '@/lib/utils'

export const emptyForm = { name: '', industry: '', currency: '', description: '', country: '', state: '', city: '', address: '', adminName: '', adminEmail: '', adminPhone: '', adminDesignation: '' }

const fieldText = (value) => typeof value === 'string' ? value : ''

export const toForm = (c) => ({
  name: fieldText(c.name), industry: fieldText(c.industry), currency: c.currency || '', description: c.description || '', country: c.country || '', state: c.state || '', city: c.city || '', address: c.address || '',
  adminName: fieldText(c.admin?.name), adminEmail: fieldText(c.admin?.email), adminPhone: fieldText(c.admin?.phone), adminDesignation: fieldText(c.admin?.designation),
})

export const fromForm = (v) => ({
  company: { name: v.name.trim(), industry: v.industry, currency: v.currency, description: v.description.trim(), country: v.country, state: v.state, city: v.city, address: v.address.trim() },
  admin: { name: v.adminName.trim(), email: v.adminEmail.trim(), phone: v.adminPhone, designation: v.adminDesignation.trim() },
})

// Duplicate name/email is decided by the server.
export function validate(v) {
  const e = {}
  if (!v.name.trim()) e.name = 'Enter the company name.'
  if (!v.industry) e.industry = 'Choose an industry.'
  if (!v.currency) e.currency = 'Choose the company currency.'
  if (!v.country) e.country = 'Choose a country.'
  if (!v.adminName.trim()) e.adminName = "Enter the Company Admin's full name."
  if (!v.adminEmail.trim()) e.adminEmail = 'Enter the login email.'
  else if (!isEmail(v.adminEmail)) e.adminEmail = 'Enter a valid email address, like name@company.com.'
  const pe = phoneError(v.adminPhone)
  if (pe) e.adminPhone = pe
  return e
}

export const FIELD_IDS = {
  name: 'cf-name', industry: 'cf-industry', currency: 'cf-currency', country: 'cf-country',
  state: 'cf-state', city: 'cf-city', address: 'cf-address', description: 'cf-desc',
  adminName: 'cf-adminName', adminDesignation: 'cf-adminDesignation', adminEmail: 'cf-adminEmail', adminPhone: 'cf-adminPhone',
}
export const focusFirst = (errors) => {
  const key = Object.keys(FIELD_IDS).find((k) => errors[k])
  if (key) document.getElementById(FIELD_IDS[key])?.focus()
}

function Section({ icon: Icon, title, children }) {
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2 border-b border-border pb-2 text-xs font-bold tracking-wider text-deep uppercase"><Icon className="size-4" aria-hidden />{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

// Wraps a field that a change request wants to update.
function Mark({ on, children, className }) {
  if (!on) return <div className={className}>{children}</div>
  return (
    <div className={`${className || ''} rounded-xl bg-muted p-3 ring-1 ring-zinc-300`}>
      <span className="mb-1.5 inline-block rounded-full bg-plum px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">Requested change</span>
      {children}
    </div>
  )
}

export function CompanyFields({ v, onChange, errors = {}, highlight = {}, current = {}, adminOnly = false, disabled = false, creating = false, emailVerification = null, emailAction = null }) {
  const set = (k) => (e) => onChange({ ...v, [k]: e.target.value })
  const country = COUNTRIES.find((c) => c.name === v.country)
  const states = country ? Object.keys(country.states) : []
  const cities = country && v.state ? country.states[v.state] || [] : []
  const changing = current.currency && v.currency && v.currency !== current.currency
  const currencyHint = changing
    ? `Existing transactions stay in ${current.currency}. Only new activity uses ${v.currency}.`
    : v.currency && v.currency === CURRENCY_BY_COUNTRY[v.country] ? `Suggested for ${v.country}. You can change it. The Company Admin cannot.` : 'Set by you. The Company Admin cannot change it.'
  const was = (k, label) => (highlight[k] && current[k] != null ? `Current: ${current[k] || '—'}` : undefined)

  return (
    <div className="space-y-8">
      {!adminOnly && (
        <Section icon={Building2} title="Company information">
          <TextField id="cf-name" className="sm:col-span-2" label="Company name" required disabled={disabled} value={v.name} error={errors.name} placeholder="e.g. Northwind Traders" maxLength={100} autoComplete="organization" onChange={set('name')} />
          <SelectField id="cf-industry" label="Industry / niche" required disabled={disabled} value={v.industry} error={errors.industry} onChange={set('industry')}>
            <option value="" disabled>Select industry</option>
            {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
          </SelectField>
          <SelectField id="cf-currency" label="Currency" required disabled={disabled} value={v.currency} error={errors.currency}
            hint={currencyHint} onChange={set('currency')}>
            <option value="" disabled>Select currency</option>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </SelectField>
          <SelectField id="cf-country" label="Country" required disabled={disabled} value={v.country} error={errors.country}
            onChange={(e) => {
              const name = e.target.value
              // Suggest a currency, but never overwrite a choice the Super Admin made.
              const kept = v.currency && v.currency !== CURRENCY_BY_COUNTRY[v.country]
              onChange({ ...v, country: name, state: '', city: '', currency: kept ? v.currency : CURRENCY_BY_COUNTRY[name] || '' })
            }}>
            <option value="" disabled>Select country</option>
            {COUNTRIES.map((c) => <option key={c.iso}>{c.name}</option>)}
          </SelectField>
          <SelectField id="cf-state" label="State / province" required={creating && !!country} disabled={disabled || !country} value={v.state} error={errors.state} hint={!country ? 'Select a country first' : undefined}
            onChange={(e) => onChange({ ...v, state: e.target.value, city: '' })}>
            <option value="">Select state / province</option>
            {states.map((s) => <option key={s}>{s}</option>)}
          </SelectField>
          <SelectField id="cf-city" label="City" disabled={disabled || !v.state} value={v.city} error={errors.city} hint={country && !v.state ? 'Select a state / province first' : undefined} onChange={set('city')}>
            <option value="">Select city</option>
            {cities.map((c) => <option key={c}>{c}</option>)}
          </SelectField>
          <TextField id="cf-address" className="sm:col-span-2" label="Address" disabled={disabled} value={v.address} error={errors.address} placeholder="Street, area, postcode" maxLength={160} autoComplete="street-address" onChange={set('address')} />
          <TextAreaField id="cf-desc" className="sm:col-span-2" label="Company description" disabled={disabled} value={v.description} error={errors.description} max={300} placeholder="What does this company do?" onChange={set('description')} />
        </Section>
      )}

      <Section icon={UserRound} title="Company admin">
        <Mark on={highlight.adminName}><TextField id="cf-adminName" label="Full name" required disabled={disabled} value={v.adminName} error={errors.adminName} hint={was('adminName')} placeholder="e.g. Ayesha Khan" autoComplete="off" onChange={set('adminName')} /></Mark>
        <Mark on={highlight.adminDesignation}><TextField id="cf-adminDesignation" label="Designation" disabled={disabled} value={v.adminDesignation} error={errors.adminDesignation} hint={was('adminDesignation')} placeholder="Owner, CEO, Director…" onChange={set('adminDesignation')} /></Mark>
        <div className="min-w-0 space-y-2">
          <Mark on={highlight.adminEmail}><TextField id="cf-adminEmail" inputAction={emailAction} type="email" label="Login email" required disabled={disabled} value={v.adminEmail} error={errors.adminEmail} hint={was('adminEmail') || 'Used to sign in. Must be unique across the platform.'} placeholder="name@company.com" autoComplete="off" onChange={set('adminEmail')} /></Mark>
          {emailVerification}
        </div>
        <Mark on={highlight.adminPhone}><PhoneField id="cf-adminPhone" label="Phone number" strict={creating} disabled={disabled} value={v.adminPhone} error={errors.adminPhone} hint={was('adminPhone')} dialHint={country?.dial} onChange={(val) => onChange({ ...v, adminPhone: val })} /></Mark>
      </Section>
    </div>
  )
}
