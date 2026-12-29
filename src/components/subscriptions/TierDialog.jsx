import { useEffect, useId, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { TextField, TextAreaField, SelectField } from '@/components/ui/fields'
import { BILLING_CYCLES, LIMIT_FIELDS, limitsFromTier, storeLimits, validateTier, blankLimits } from '@/lib/subscriptions'
import { cn } from '@/lib/utils'
import { billing } from '@/lib/billingStore'

const boxClass = 'size-4 rounded accent-primary'

// One limit: "Included" checkbox, a whole-number input (0 allowed), and an Unlimited checkbox.
function LimitRow({ field, value, error, onChange }) {
  const id = useId()
  const off = !value.on
  const cap = value.unlimited
  return (
    <div className={cn('grid gap-3 rounded-xl border border-border px-3.5 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center', off && 'bg-muted/50')}>
      <div className="min-w-0">
        <label htmlFor={`${id}-on`} className="flex items-center gap-2.5 text-sm font-semibold">
          <input id={`${id}-on`} type="checkbox" className={boxClass} checked={value.on}
            onChange={(e) => onChange({ ...value, on: e.target.checked })} />
          {field.label}
        </label>
        {off && <p className="mt-1 pl-6 text-xs text-muted-foreground">Not included in this tier</p>}
      </div>
      <div className="flex items-center gap-2 pl-6 sm:pl-0">
        <label htmlFor={`${id}-value`} className="sr-only">{field.label} limit</label>
        <input id={`${id}-value`} type="number" inputMode="numeric" min={0} step={1}
          value={cap ? '' : value.value} disabled={off || cap} placeholder={cap ? 'Unlimited' : '0'}
          aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange({ ...value, value: e.target.value })}
          className={cn('tnum h-11 w-28 rounded-xl bg-white px-3 text-base shadow-input outline-none transition-[box-shadow] duration-150 hover:shadow-[0_0_0_1px_#a1a1aa] focus-visible:shadow-[0_0_0_2px_#8e238f,0_0_0_5px_#8e238f26] disabled:bg-muted disabled:text-muted-foreground sm:text-sm',
            error && 'shadow-[0_0_0_2px_#18181b]')} />
      </div>
      <label className="flex items-center gap-2 pl-6 text-[13px] font-medium sm:pl-0">
        <input type="checkbox" className={boxClass} checked={cap} disabled={off}
          onChange={(e) => onChange({ ...value, unlimited: e.target.checked })} />
        Unlimited
      </label>
      {error && <p id={`${id}-err`} role="alert" className="pl-6 text-xs font-semibold sm:col-span-3 sm:pl-0">{error}</p>}
    </div>
  )
}

// Create or edit a standard tier. Custom tiers are created from a company, not here.
// `custom` builds a tier for one company: no default flag or status. `initial` pre-fills it (e.g. the current plan).
export function TierDialog({ open, onClose, tier, tiers, companyCount = 0, defaultTier, onSave, custom = false, initial = null, title, description }) {
  const editing = !!tier
  const src = tier || initial
  const [form, setForm] = useState(() => ({
    name: src?.name ?? '',
    description: src?.description ?? '',
    price: src ? String(src.price) : '0',
    billingCycle: src?.billingCycle ?? '',
    isDefault: tier ? tier.id === defaultTier?.id : false,
    active: tier ? tier.status === 'active' : true,
    assignNow: true,
    ...(src ? limitsFromTier(src.limits) : blankLimits()),
  }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const paid = Number(form.price) > 0
  const isDefaultLocked = !!defaultTier && defaultTier.id !== tier?.id
  const isCurrentDefault = editing && tier.id === defaultTier?.id
  // Pre-save review (Flow 6): the companies on this tier and how many are already above a lowered limit.
  const [impact, setImpact] = useState(null)
  const reviewKey = JSON.stringify([form.price, paid ? form.billingCycle : null, storeLimits(form)])
  useEffect(() => {
    if (!editing || companyCount === 0) return undefined
    let live = true
    const timer = setTimeout(() => {
      billing.tierImpact(tier.id, { price: Number(form.price), billingCycle: paid ? form.billingCycle : null, limits: storeLimits(form) })
        .then((r) => { if (live) setImpact(r) })
        .catch(() => { if (live) setImpact(null) })
    }, 400)
    return () => { live = false; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewKey, editing, companyCount])

  // The dialog stays busy until the save has finished, so the button shows its loader for the whole request.
  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    const errs = validateTier(form, tiers, tier?.id)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    try {
      await onSave({
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        billingCycle: paid ? form.billingCycle : null,
        limits: storeLimits(form),
        isDefault: !custom && (isCurrentDefault || (!isDefaultLocked && form.isDefault)),
        status: editing ? tier.status : custom ? 'active' : form.active ? 'active' : 'inactive',
        ...(custom ? { assignNow: form.assignNow } : {}),
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} size="lg" busy={saving}
      title={title || (editing ? `Edit ${tier.name}` : 'Create tier')}
      description={description || 'Set the price and the limits. A limit can be Unlimited, a whole number (zero allowed), or left out of the tier.'}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" form="tier-form" loading={saving}>{editing ? 'Save changes' : custom ? 'Create and assign' : 'Create tier'}</Button>
      </>}>
      <form id="tier-form" onSubmit={submit} noValidate className="space-y-6">
        {editing && companyCount > 0 && (
          <p role="status" className="rounded-xl border border-primary/25 bg-accent p-3.5 text-[13px] font-medium text-accent-foreground">
            This tier is used by {companyCount} {companyCount === 1 ? 'company' : 'companies'}. Each company gets the change from its own next billing cycle. Its current invoice and plan stay as they are until then.
            Nothing is deleted when a limit is lowered; a company over its new limit cannot create more until it is back under it.
          </p>
        )}
        {editing && companyCount > 0 && impact?.changed && (
          <div className="rounded-xl border border-border p-3.5 text-sm">
            <p className="font-semibold">Review before saving</p>
            <p className="text-muted-foreground">{impact.lines}</p>
            {impact.overLimit > 0 && (
              <p className="mt-1 font-medium text-destructive">
                {impact.overLimit} of {impact.companies} {impact.companies === 1 ? 'company is' : 'companies are'} already above a new limit. Each has 48 hours from its effective date to bring usage within it.
              </p>
            )}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2" aria-label="Tier details">
          <TextField label="Tier name" required value={form.name} onChange={set('name')} error={errors.name} maxLength={60} />
          <TextField label="Price" required inputMode="decimal" value={form.price} onChange={set('price')} error={errors.price} hint="Zero means free." />
          <SelectField label="Billing cycle" required={paid} value={form.billingCycle} onChange={set('billingCycle')} error={errors.billingCycle}
            hint={paid ? undefined : 'Not needed for a free tier.'} disabled={!paid}>
            <option value="">Choose a cycle</option>
            {BILLING_CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
          </SelectField>
          <TextAreaField label="Internal note" className="sm:col-span-2" value={form.description} onChange={set('description')} max={200} />
        </section>

        <section aria-label="Limits" className="space-y-3">
          <h3 className="text-sm font-semibold">Limits</h3>
          <p className="rounded-xl bg-muted p-3.5 text-[13px] text-pretty text-muted-foreground">
            A branch can have only one Branch Manager and one Inventory Manager. If this tier allows several of each but only one branch, a company on it still cannot create more than one of each per branch.
          </p>
          {['Branches & employees', 'Products', 'Bundles'].map((group) => (
            <div key={group} className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{group}</p>
              {LIMIT_FIELDS.filter((f) => f.group === group).map((f) => (
                <LimitRow key={f.key} field={f}
                  value={form[f.key]} error={errors[f.key]}
                  onChange={(v) => setForm((s) => ({ ...s, [f.key]: v }))} />
              ))}
            </div>
          ))}
        </section>

        {custom && !editing && (
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input type="checkbox" className="size-4" checked={form.assignNow} onChange={(e) => setForm((f) => ({ ...f, assignNow: e.target.checked }))} />
            Assign to this company now
          </label>
        )}
        {!custom && <section aria-label="Status and default" className="space-y-3">
          {!editing && (
            <label className="flex items-center gap-2.5 text-sm font-semibold">
              <input type="checkbox" className={boxClass} checked={form.active} onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))} />
              Active (shown in plan dropdowns)
            </label>
          )}
          {/* Spec §3.2: one default for new companies. The choice only shows while no tier is the default. */}
          {isCurrentDefault && <p className="text-sm font-semibold">This is the default tier for new companies.</p>}
          {isDefaultLocked && <p className="text-sm text-muted-foreground">{defaultTier.name} is the default tier for new companies. Make this tier the default by editing {defaultTier.name}.</p>}
          {!defaultTier && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">Default tier for new companies</legend>
              {[[true, 'Yes, default for new companies'], [false, 'No']].map(([v, label]) => (
                <label key={label} className="flex items-center gap-2.5 text-sm">
                  <input type="radio" name="tier-default" className="size-4" checked={form.isDefault === v} onChange={() => setForm((f) => ({ ...f, isDefault: v }))} />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
        </section>}
      </form>
    </Dialog>
  )
}

export default TierDialog
