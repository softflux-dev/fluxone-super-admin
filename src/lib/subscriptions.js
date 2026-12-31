// Subscription rules and mock data (UI only). Rules follow the Subscriptions & Invoices spec as agreed:
// - Trigger points: branches & employees, products, bundles. No sales-per-day limit.
// - A limit can be Unlimited, set to a whole number (0 allowed), or not included in the tier.
// - Variants count as one product.
// - Billing is prepaid.
// Open decisions are left as-is in the UI and listed in the PR notes.

export const LIMIT_FIELDS = [
  { key: 'maxBranches', label: 'Branches', group: 'Branches & employees', default: 1 },
  { key: 'maxBranchManagers', label: 'Branch managers', group: 'Branches & employees', default: 1, derived: true },
  { key: 'maxInventoryManagers', label: 'Inventory managers', group: 'Branches & employees', default: 1, derived: true },
  { key: 'maxCashiers', label: 'Cashiers', group: 'Branches & employees', default: 1 },
  { key: 'maxTotalEmployees', label: 'Total employees (overall cap)', group: 'Branches & employees', optional: true, default: 10 },
  { key: 'maxProducts', label: 'Products', group: 'Products', default: 10 },
  { key: 'maxBundles', label: 'Bundles', group: 'Bundles', default: 5 },
]

// Branch managers and inventory managers are not typed: each branch has one of each, so they follow the Branches limit.
export const FORM_LIMIT_FIELDS = LIMIT_FIELDS.filter((f) => !f.derived)
export const BRANCH_ROLE_NOTE = 'Only one branch has one Branch Manager and one Inventory Manager. Their limits are set by the Branches limit automatically.'

// Copies the Branches limit into the branch manager and inventory manager limits. Works on stored and form shapes.
export function withDerivedRoleLimits(limits) {
  const b = limits.maxBranches
  if (!b) return limits
  return { ...limits, maxBranchManagers: { ...b }, maxInventoryManagers: { ...b } }
}

export const ROLE_LIMIT_KEYS = ['maxBranchManagers', 'maxInventoryManagers', 'maxCashiers']
export const BILLING_CYCLES = ['Monthly', 'Quarterly', 'Yearly', 'One-time license']
export const INVOICE_STATUSES = ['Upcoming', 'Unpaid', 'Overdue', 'Paid', 'Cancelled']
export const INVOICE_TYPES = ['Subscription', 'Custom', 'Enterprise License', 'Manual']

// A limit value in a form or a tier:
//   on: the tier includes this limit   unlimited: no cap   value: whole number, 0 allowed (kept as text in forms)
export const blankLimit = (f) => ({ on: !f.optional, unlimited: false, value: String(f.default) })

export function blankLimits() {
  return Object.fromEntries(FORM_LIMIT_FIELDS.map((f) => [f.key, blankLimit(f)]))
}

export function limitsFromTier(limits) {
  return Object.fromEntries(FORM_LIMIT_FIELDS.map((f) => {
    const l = limits?.[f.key]
    if (!l) return [f.key, { on: false, unlimited: false, value: '0' }]
    return [f.key, { on: true, unlimited: !!l.unlimited, value: l.unlimited ? '' : String(l.value) }]
  }))
}

// Turns a form limit into the stored shape.
export function storeLimits(form) {
  return withDerivedRoleLimits(Object.fromEntries(FORM_LIMIT_FIELDS.map((f) => {
    const l = form[f.key]
    if (!l.on) return [f.key, null]
    return [f.key, l.unlimited ? { unlimited: true } : { value: Number(l.value) }]
  })))
}

export function limitText(l) {
  if (!l || !l.on) return 'Not included'
  if (l.unlimited) return 'Unlimited'
  return String(Number(l.value))
}

// Stored limit (from storeLimits) → display text
export function storedLimitText(l) {
  if (!l) return 'Not included'
  if (l.unlimited) return 'Unlimited'
  return String(l.value)
}

export function validateTier(form, tiers, editingId) {
  const e = {}
  const name = form.name.trim()
  if (!name) e.name = 'Tier name is required.'
  else if (tiers.some((t) => t.id !== editingId && t.name.toLowerCase() === name.toLowerCase())) e.name = 'Another tier already uses this name.'

  const price = Number(form.price)
  if (form.price === '' || !(price >= 0)) e.price = 'Enter a price of zero or more.'
  else if (price > 0 && !form.billingCycle) e.billingCycle = 'Choose a billing cycle for a paid tier.'

  for (const f of FORM_LIMIT_FIELDS) {
    const l = form[f.key]
    if (!l.on || l.unlimited) continue
    if (!/^\d+$/.test(String(l.value).trim())) e[f.key] = 'Enter a whole number, zero or more.'
  }

  const total = form.maxTotalEmployees
  if (total.on && !total.unlimited && !e.maxTotalEmployees) {
    const roleMax = ROLE_LIMIT_KEYS
      .map((k) => withDerivedRoleLimits(form)[k])
      .filter((l) => l.on && !l.unlimited)
      .map((l) => Number(l.value))
    if (roleMax.length && Number(total.value) < Math.max(...roleMax)) {
      e.maxTotalEmployees = 'Cannot be smaller than the largest single role limit.'
    }
  }
  return e
}

// Usage vs limit → tone for the progress bar. Thresholds follow the spec: green < 80, amber 80–99, red at 100.
export function usageState(used, limit) {
  if (!limit) return { tone: 'off', pct: 0 }
  if (limit.unlimited) return { tone: 'unlimited', pct: 0 }
  const max = Number(limit.value)
  if (max === 0) return { tone: used > 0 ? 'red' : 'green', pct: used > 0 ? 100 : 0 }
  const pct = Math.round((used / max) * 100)
  return { tone: pct >= 100 ? 'red' : pct >= 80 ? 'amber' : 'green', pct }
}

const money = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })
export const formatMoney = (amount, currency = 'PKR') => `${currency} ${money.format(amount)}`

// ─── Dates (YYYY-MM-DD, noon local so time zones never shift the day) ───

const toDate = (s) => new Date(`${s}T12:00:00`)
const toIso = (d) => d.toISOString().slice(0, 10)
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return toIso(d) }
export const addMonths = (s, n) => { const d = toDate(s); d.setMonth(d.getMonth() + n); return toIso(d) }
export const cycleMonths = (cycle) => ({ Monthly: 1, Quarterly: 3, Yearly: 12 }[cycle] ?? 0)

// The date the UI treats as today. Demo value, matching the spec's date. Replace with the system clock in the real app.
export const BILLING_TODAY = '2026-12-22'

// ─── Mock seed ──────────────────────────────────────────────
// One real company (the dev database's Software Flux Solution) so Super Admin and the B2B portal show the same data.

export const SFS_ID = '33333333-3333-3333-3333-333333333333'

const L = (v) => (v === 'unlimited' ? { unlimited: true } : v === undefined ? null : { value: v })

export const MOCK_TIERS = [
  {
    id: 'tier-free', name: 'Free', kind: 'standard', description: 'Starter plan for a single shop.',
    price: 0, billingCycle: null, status: 'active',
    limits: { maxBranches: L(1), maxBranchManagers: L(1), maxInventoryManagers: L(1), maxCashiers: L(1), maxTotalEmployees: null, maxProducts: L(10), maxBundles: L(2) },
  },
  {
    id: 'tier-growth', name: 'Growth', kind: 'standard', description: 'Multi-branch companies.',
    price: 49, billingCycle: 'Monthly', status: 'active',
    limits: { maxBranches: L(3), maxBranchManagers: L(3), maxInventoryManagers: L(3), maxCashiers: L(10), maxTotalEmployees: L(12), maxProducts: L(500), maxBundles: L('unlimited') },
  },
  {
    id: 'tier-basic-2025', name: 'Basic 2025', kind: 'standard', description: 'Retired plan.',
    price: 19, billingCycle: 'Monthly', status: 'inactive',
    limits: { maxBranches: L(2), maxBranchManagers: L(2), maxInventoryManagers: L(2), maxCashiers: L(4), maxTotalEmployees: null, maxProducts: L(100), maxBundles: L(0) },
  },
]

// Plan per company. Usage here is mock; the spec says real usage is counted live from records.
export const MOCK_ASSIGNMENTS = {
  [SFS_ID]: {
    tierId: 'tier-growth', startedAt: '2026-11-22', nextBillingDate: '2027-01-22', pending: null,
    usage: { maxBranches: 2, maxBranchManagers: 2, maxInventoryManagers: 3, maxCashiers: 7, maxTotalEmployees: 12, maxProducts: 412, maxBundles: 4 },
    history: [{ at: '2026-11-22 09:00', by: 'Super Admin', from: 'No plan', to: 'Growth', tierId: 'tier-growth', effectiveOn: '2026-11-22' }],
  },
}

const line = (description, amount) => ({ description, amount })

// Statuses are the settled values for BILLING_TODAY. The store re-settles on every change.
export const MOCK_INVOICES = [
  { id: 'BIL-2026-0001', companyId: SFS_ID, plan: 'Growth', type: 'Subscription', periodFrom: '2026-11-22', periodTo: '2026-12-21', issueDate: '2026-11-22', dueDate: '2026-11-29', amount: 49, currency: 'PKR', status: 'Paid', paidAt: '2026-11-25', paymentMethod: 'Bank Transfer', paymentReference: 'TRX-88121', lines: [line('Growth plan, monthly', 49)], notifications: [{ template: 'Invoice issued', sentTo: 'hammad.abbasi211@gmail.com', sentAt: '2026-11-22 09:00', trigger: 'Automatic' }], history: [{ at: '2026-11-22 09:00', by: 'System', from: '—', to: 'Unpaid' }, { at: '2026-11-25 14:10', by: 'Super Admin', from: 'Unpaid', to: 'Paid' }] },
  { id: 'BIL-2026-0002', companyId: SFS_ID, plan: 'Growth', type: 'Subscription', periodFrom: '2026-12-22', periodTo: '2027-01-21', issueDate: '2026-12-22', dueDate: '2026-12-29', amount: 49, currency: 'PKR', status: 'Unpaid', lines: [line('Growth plan, monthly', 49)], notifications: [{ template: 'Invoice issued', sentTo: 'hammad.abbasi211@gmail.com', sentAt: '2026-12-22 09:00', trigger: 'Automatic' }], history: [{ at: '2026-12-22 09:00', by: 'System', from: '—', to: 'Unpaid' }] },
  { id: 'BIL-2027-0003', companyId: SFS_ID, plan: 'Growth', type: 'Subscription', periodFrom: '2027-01-22', periodTo: '2027-02-21', issueDate: '2027-01-22', dueDate: '2027-01-29', amount: 49, currency: 'PKR', status: 'Upcoming', lines: [line('Growth plan, monthly', 49)], notifications: [], history: [{ at: '2026-12-22 09:00', by: 'System', from: '—', to: 'Upcoming' }] },
  { id: 'BIL-2026-0007', companyId: SFS_ID, plan: 'Manual', type: 'Manual', periodFrom: null, periodTo: null, issueDate: '2026-12-05', dueDate: '2026-12-12', amount: 15000, currency: 'PKR', status: 'Overdue', lines: [line('Setup support visit', 15000)], notifications: [{ template: 'Invoice issued', sentTo: 'hammad.abbasi211@gmail.com', sentAt: '2026-12-05 09:00', trigger: 'Automatic' }, { template: 'Overdue', sentTo: 'hammad.abbasi211@gmail.com', sentAt: '2026-12-13 09:00', trigger: 'Automatic' }], history: [{ at: '2026-12-05 09:00', by: 'Super Admin', from: '—', to: 'Unpaid' }, { at: '2026-12-13 00:05', by: 'System', from: 'Unpaid', to: 'Overdue' }] },
]

export const MOCK_BILLING_SETTINGS = {
  supportEmail: 'support@softflux.example',
  supportPhone: '+92 300 0000000',
  billingCurrency: 'PKR',
  paymentTermDays: 7,
  reminderBeforeDue: [7, 1],
  overdueAfter: [1, 7, 14],
}

// ─── Account helpers (B2B Accounts screens) ─────────────────

export const activeStandardTiers = (tiers) => tiers.filter((t) => t.kind === 'standard' && t.status === 'active')

// Usage rows for a plan. Only limits the plan includes are shown.
export function planUsageRows(plan) {
  return LIMIT_FIELDS
    .filter((f) => plan.limits[f.key])
    .map((f) => ({ key: f.key, label: f.label, used: plan.usage?.[f.key] ?? 0, limit: plan.limits[f.key] }))
}

// Usage above any new limit: listed in the change-plan warning. Nothing is removed.
export function overLimitWarnings(usage, limits) {
  return LIMIT_FIELDS.filter((f) => {
    const l = limits[f.key]
    return l && !l.unlimited && (usage?.[f.key] ?? 0) > Number(l.value)
  }).map((f) => `${f.label}: using ${usage?.[f.key] ?? 0}, new limit ${limits[f.key].value}`)
}

// Next billing cycle start, from a date string (YYYY-MM-DD).
export function nextCycleDate(iso) {
  return addMonths(iso, 1)
}
