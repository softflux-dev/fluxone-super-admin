import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Layers, Plus, RefreshCw, Repeat } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { SelectField } from '@/components/ui/fields'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { TierDialog } from '@/components/subscriptions/TierDialog'
import { EnterpriseLicenseDialog } from '@/components/subscriptions/EnterpriseLicenseDialog'
import { useBilling, billing, planFor, refreshBilling } from '@/lib/billingStore'
import { useStore } from '@/store'
import {
  BILLING_TODAY, LIMIT_FIELDS, activeStandardTiers, formatMoney, overLimitWarnings, planUsageRows, storedLimitText,
} from '@/lib/subscriptions'
import { cn, fmtDate } from '@/lib/utils'

// Date text for a YYYY-MM-DD value. Empty or invalid input shows a dash instead of throwing while the page renders.
const day = (iso) => (iso && !Number.isNaN(new Date(`${iso}T12:00:00`).getTime()) ? fmtDate(`${iso}T12:00:00`) : '—')
// "2026-12-30T10:00" (a datetime-local value) to ISO text, or null when it is not a real date and time.
const toIsoOrNull = (value) => {
  const d = new Date(value)
  return value && !Number.isNaN(d.getTime()) ? d.toISOString() : null
}
const priceText = (p) => (p.price === 0 ? 'Free' : `${formatMoney(p.price, p.currency)} / ${p.billingCycle}`)

// Plan type badge (text, so it never depends on colour).
export function PlanChip({ plan }) {
  if (!plan) return <span className="text-xs text-muted-foreground">Not assigned</span>
  const custom = plan.type !== 'Standard'
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-1.5">
      <span className="truncate text-sm font-semibold">{plan.name}</span>
      {custom && <span className="rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-bold text-accent-foreground">{plan.type === 'Enterprise License' ? 'Enterprise' : 'Custom'}</span>}
    </span>
  )
}

// Bar tones: a light tint below 80%, full plum at 80–99%, dark plum at 100%. The words say it too.
function UsageBar({ used, limit }) {
  const pct = limit === 0 ? (used > 0 ? 100 : 0) : Math.min(100, Math.round((used / limit) * 100))
  const word = pct >= 100 ? 'At limit' : pct >= 80 ? 'Near limit' : null
  const fill = pct >= 100 ? 'bg-plum' : pct >= 80 ? 'bg-primary' : 'bg-primary/40'
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}>
        <div className={cn('h-full rounded-full transition-[width] duration-300', fill)} style={{ width: `${pct}%` }} />
      </div>
      <span className="tnum w-28 text-right text-xs font-semibold">{used} / {limit}{word && <span className="block text-[10px] font-bold text-muted-foreground">{word}</span>}</span>
    </div>
  )
}

// Local date and time helpers. The server checks the real dates; these only guide the form.
const pad = (n) => String(n).padStart(2, '0')
const localNow = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` }
const localToday = () => localNow().slice(0, 10)
const zoneName = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time'

// Change plan. A paid plan can change next billing cycle (default), immediately, or at a chosen future time
// no later than the next billing date. The amounts shown here are a preview; the server calculates the real ones.
function ChangePlanDialog({ company, state, onClose }) {
  const plan = planFor(state, company.ref || company.id)
  const paid = Boolean(plan) && plan.price > 0
  const options = [
    ...activeStandardTiers(state.tiers),
    ...state.tiers.filter((t) => t.kind === 'custom' && t.companyId === company.id && t.status === 'active'),
  ]
  const [tierId, setTierId] = useState('')
  const [pickedOption, setOption] = useState('next')
  const [when, setWhen] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const next = options.find((t) => t.id === tierId)
  // A standard plan always starts at the next billing cycle. Immediate and chosen-time changes are for custom plans only.
  const standardTarget = next?.kind === 'standard'
  const option = paid && standardTarget ? 'next' : pickedOption
  const nextDate = plan?.nextBillingDate || null
  const currency = state.settings.billingCurrency
  const money = (n) => formatMoney(n, currency)
  const diff = next && plan ? next.price - plan.price : 0
  const effective = !paid || option === 'now' ? localToday() : option === 'chosen' ? when.slice(0, 10) : nextDate || localToday()
  const chosenProblem = option !== 'chosen' ? '' : !when ? 'Choose a date and time.'
    : when <= localNow() ? 'The chosen time must be in the future.'
    : nextDate && when.slice(0, 10) > nextDate ? `The chosen date cannot be later than the next billing date (${day(nextDate)}).` : ''
  const warnings = next && plan ? overLimitWarnings(plan.usage, next.limits) : []
  const adjustmentText = !paid || option === 'next' || !next ? null
    : diff > 0 ? `Upgrade: ${money(diff)} is invoiced for the difference.`
    : diff < 0 ? `Downgrade: ${money(-diff)} is kept as credit and applied to the next invoice. Nothing is refunded.`
    : 'Same price: no adjustment.'
  const submit = async (e) => {
    e.preventDefault()
    if (!next) return setError('Choose the new plan.')
    if (chosenProblem) return setError(chosenProblem)
    // A chosen time must parse to a real date before it is sent. An invalid value used to throw a RangeError here.
    const startsAt = option === 'chosen' ? toIsoOrNull(when) : null
    if (option === 'chosen' && !startsAt) return setError('Choose a valid date and time.')
    const payload = !paid || option === 'next' ? {} : option === 'now' ? { immediate: true } : { startsAt }
    setSaving(true)
    const err = await billing.assignPlan(company.id, next.id, payload)
    setSaving(false)
    if (err) return setError(err)
    onClose(next, effective)
  }
  return (
    <Dialog open onClose={() => onClose()} size="md" title="Change plan"
      description={plan ? 'Choose when the change takes effect. Nothing is removed.' : 'No plan is assigned yet. This plan starts now.'}
      footer={<>
        <Button variant="secondary" onClick={() => onClose()}>Cancel</Button>
        <Button type="submit" form="change-plan-form" disabled={!next || saving}>{saving ? 'Saving…' : 'Confirm change'}</Button>
      </>}>
      <form id="change-plan-form" onSubmit={submit} noValidate className="space-y-5">
        <SelectField label="New plan" required value={tierId} onChange={(e) => { setTierId(e.target.value); setError('') }} error={error}>
          <option value="">Choose a plan</option>
          {options.map((t) => <option key={t.id} value={t.id}>{t.name}{t.kind === 'custom' ? ' (custom)' : ''}</option>)}
        </SelectField>

        {paid && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold">When does it take effect?</legend>
            {[
              ['next', 'Next billing cycle', nextDate ? `From ${day(nextDate)}. No charge now.` : 'From the next billing date. No charge now.'],
              ['now', 'Immediately', 'Starts now. The price difference is settled now.'],
              ['chosen', 'Chosen date and time', `Up to ${nextDate ? day(nextDate) : 'the next billing date'}. Times are in ${zoneName()}.`],
            ].filter(([value]) => !standardTarget || value === 'next').map(([value, label, hint]) => (
              <label key={value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3">
                <input type="radio" name="change-option" value={value} checked={option === value} onChange={() => { setOption(value); setError('') }} className="mt-1" />
                <span><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
              </label>
            ))}
            {standardTarget && <p className="text-xs text-muted-foreground">Standard plans start at the next billing cycle. Immediate and chosen-time changes are available for custom plans only.</p>}
            {option === 'chosen' && (
              <div className="pt-1">
                <label htmlFor="change-when" className="mb-1.5 block text-sm font-semibold">Date and time</label>
                <input id="change-when" type="datetime-local" value={when} min={localNow()} max={nextDate ? `${nextDate}T23:59` : undefined}
                  onChange={(e) => { setWhen(e.target.value); setError('') }} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" />
                {chosenProblem && <p className="mt-1.5 text-xs text-destructive">{chosenProblem}</p>}
              </div>
            )}
          </fieldset>
        )}

        {next && (
          <div className="space-y-4">
            <dl className="grid gap-3 rounded-xl border border-border p-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted-foreground">Price</dt><dd className="font-semibold">{next.price === 0 ? 'Free' : `${money(next.price)} / ${next.billingCycle}`}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Takes effect</dt><dd className="font-semibold">{option === 'chosen' ? (toIsoOrNull(when) ? fmtDate(when) : 'Choose a date and time') : day(effective)}</dd></div>
              {adjustmentText && <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Price adjustment</dt><dd className="font-semibold">{adjustmentText}</dd></div>}
            </dl>
            <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
              {LIMIT_FIELDS.filter((f) => next.limits[f.key]).map((f) => (
                <li key={f.key} className="flex justify-between gap-3"><span className="text-muted-foreground">{f.label}</span><span className="tnum font-semibold">{storedLimitText(next.limits[f.key])}</span></li>
              ))}
            </ul>
            {warnings.length > 0 && (
              <div role="status" className="flex items-start gap-2.5 rounded-xl border border-plum bg-accent p-3.5 text-[13px]">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <div>
                  <p className="font-semibold">Current usage is above the new limits</p>
                  <ul className="mt-1 list-disc pl-4">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                  <p className="mt-1.5 text-muted-foreground">The company is told and given time to reduce. Nothing is deleted.</p>
                </div>
              </div>
            )}
          </div>
        )}
      </form>
    </Dialog>
  )
}

// Placeholder for the plan details while billing loads (same height as the loaded details, so nothing jumps).
function PlanSkeleton() {
  return (
    <div role="status" aria-label="Loading plan" className="mt-4 grid gap-4 sm:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-5 w-32" />
        </div>
      ))}
    </div>
  )
}

// The Subscription tab on a B2B account: current plan, usage, change plan, custom tier, history.
export function SubscriptionTab({ company, chooseOnOpen = false, onChooseOpened }) {
  const state = useBilling()
  const plan = planFor(state, company.ref || company.id)
  const pendingTier = plan?.pending ? state.tiers.find((t) => t.id === plan.pending.tierId) : null
  const [changing, setChanging] = useState(false)
  const [choosing, setChoosing] = useState(chooseOnOpen)
  useEffect(() => { if (chooseOnOpen) onChooseOpened?.() }, [chooseOnOpen, onChooseOpened])
  const [customizing, setCustomizing] = useState(false)
  const [enterprise, setEnterprise] = useState(false)
  const [notice, setNotice] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const { toast } = useStore()

  return (
    <div className="space-y-6">
      {notice && <p role="status" className="rounded-xl bg-muted p-3.5 text-sm">{notice}</p>}

      <section className="surface p-5 sm:p-6" aria-labelledby="plan-h">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="plan-h" className="flex items-center gap-2 text-base font-semibold"><Layers className="size-4" aria-hidden />Current plan</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setChoosing(true)}><Plus className="size-4" aria-hidden />Create custom tier</Button>
            <Button size="sm" onClick={() => setChanging(true)}><Repeat className="size-4" aria-hidden />{plan ? 'Change plan' : 'Assign plan'}</Button>
          </div>
        </div>

        {plan ? (
          <>
            <dl className="mt-4 grid gap-4 sm:grid-cols-4">
              <div><dt className="text-xs text-muted-foreground">Plan</dt><dd className="mt-1"><PlanChip plan={plan} /></dd></div>
              <div><dt className="text-xs text-muted-foreground">Price</dt><dd className="mt-1 text-sm font-semibold tnum">{priceText(plan)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Started</dt><dd className="mt-1 text-sm font-semibold">{day(plan.startedAt)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Next billing date</dt><dd className="mt-1 text-sm font-semibold">{plan.nextBillingDate ? day(plan.nextBillingDate) : '—'}</dd></div>
            </dl>
            {plan.type !== 'Standard' && (
              <div role="note" className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-muted/60 p-3.5">
                <p className="max-w-2xl text-sm">
                  <span className="font-semibold">Custom plan.</span>{' '}
                  Its price, limits and details can only be edited in the Subscriptions module. Changes there apply to each company from its next billing cycle.
                </p>
                <Link to="/subscriptions?tab=custom" className="inline-flex items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">
                  Open in Subscriptions
                </Link>
              </div>
            )}
            {plan?.pendingTierChange && (
              <p role="status" className="mt-4 rounded-xl bg-muted p-3 text-sm">
                Plan change from {day(plan.pendingTierChange.effectiveOn)}: {plan.pendingTierChange.lines}
              </p>
            )}
            {pendingTier && (
              <p role="status" className="mt-4 rounded-xl bg-muted p-3 text-sm">
                Scheduled: {pendingTier.name} from {day(plan.pending.effectiveOn)}.{' '}
                <Button variant="secondary" size="sm" loading={cancelling} onClick={async () => {
                  setCancelling(true)
                  const err = await billing.cancelScheduledChange(company.id)
                  setCancelling(false)
                  if (err) return toast('error', err)
                  const message = 'Scheduled change cancelled. The current plan continues.'
                  setNotice(message)
                  toast('success', message)
                }}>{cancelling ? 'Cancelling…' : 'Cancel scheduled change'}</Button>
              </p>
            )}
          </>
        ) : (
          !state.loaded && !state.error
            ? <PlanSkeleton />
            : state.error
              ? <EmptyState icon={Layers} title="Could not load the plan" body={state.error} action={<Button variant="secondary" onClick={() => refreshBilling()}><RefreshCw className="size-4" aria-hidden />Try again</Button>} />
              : <EmptyState icon={Layers} title="No plan assigned" body="Assign a plan to set this company's limits." />
        )}
      </section>

      {plan && (
        <section className="surface p-5 sm:p-6" aria-labelledby="usage-h">
          <h2 id="usage-h" className="text-base font-semibold">Usage</h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Counted from the company's records.</p>
          <div className="mt-4 space-y-4">
            {planUsageRows(plan).map((row) => (
              <div key={row.key}>
                <p className="mb-1.5 text-sm font-medium">{row.label}</p>
                {row.limit.unlimited ? <p className="text-xs text-muted-foreground">{row.used} used · Unlimited</p> : <UsageBar used={row.used} limit={Number(row.limit.value)} />}
              </div>
            ))}
          </div>
        </section>
      )}

      {plan?.history?.length > 0 && (
        <section className="surface p-5 sm:p-6" aria-labelledby="hist-h">
          <h2 id="hist-h" className="text-base font-semibold">Plan history</h2>
          <ol className="mt-3 divide-y divide-border/70 text-sm">
            {plan.history.map((h, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span><b className="font-semibold">{h.from}</b> → <b className="font-semibold">{h.to}</b></span>
                <span className="text-xs text-muted-foreground">{h.at} · {h.by} · effective {h.effectiveOn}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {changing && (
        <ChangePlanDialog company={company} state={state}
          onClose={(tier, effective) => {
            setChanging(false)
            if (tier) setNotice(`${tier.name} ${effective === BILLING_TODAY ? 'is active now' : `takes effect on ${day(effective)}`}. The Company Admin is emailed.`)
          }} />
      )}
      {choosing && (
        <Dialog open onClose={() => setChoosing(false)} title="Create custom tier" description={`Choose the kind of tier for ${company.name}.`}>
          <div className="grid gap-3">
            <button type="button" onClick={() => { setChoosing(false); setCustomizing(true) }} className="rounded-xl border border-border p-4 text-left transition-colors hover:bg-muted">
              <span className="block text-sm font-semibold">Custom Limits</span>
              <span className="mt-1 block text-[13px] text-muted-foreground">Starts from the current plan with its own limits and price. Only this company can use it.</span>
            </button>
            <button type="button" onClick={() => { setChoosing(false); setEnterprise(true) }} className="rounded-xl border border-border p-4 text-left transition-colors hover:bg-muted">
              <span className="block text-sm font-semibold">Enterprise White-Label License</span>
              <span className="mt-1 block text-[13px] text-muted-foreground">A one-time license with its own product name, domain and provisioning status.</span>
            </button>
          </div>
        </Dialog>
      )}
      {enterprise && (
        <EnterpriseLicenseDialog open company={company} onClose={() => setEnterprise(false)}
          onCreated={(name) => setNotice(`${name} is assigned now. The Company Admin is emailed.`)} />
      )}
      {customizing && (
        <TierDialog open onClose={() => setCustomizing(false)} custom tiers={state.tiers} companyCount={0}
          title={`Create custom tier for ${company.name}`}
          description="Starts from the current plan. Only this company can use it. It is assigned now."
          initial={plan ? { name: `${company.name} Custom`, description: '', price: plan.price, billingCycle: plan.billingCycle, limits: plan.limits } : { name: `${company.name} Custom`, description: '', price: 0, billingCycle: null, limits: null }}
          onSave={async ({ assignNow, ...payload }) => {
            const err = await billing.createCustomTier(company.id, payload, assignNow)
            if (err) return toast('error', err)
            const message = assignNow ? `${payload.name} is assigned now. The Company Admin is emailed.` : `${payload.name} is saved and not assigned yet.`
            setCustomizing(false)
            setNotice(message)
            toast('success', message)
          }} />
      )}
    </div>
  )
}

export default SubscriptionTab

// Plan cell for a company row, read from the shared store.
// Until billing has loaded, show a placeholder: "Not assigned" would be wrong while the data is still on its way.
export function CompanyPlanChip({ companyId }) {
  const state = useBilling()
  if (!state.loaded && !state.error) return <Skeleton className="h-4 w-24" />
  if (state.error && !state.loaded) return <span className="text-xs text-muted-foreground">Could not load</span>
  return <PlanChip plan={planFor(state, companyId)} />
}
