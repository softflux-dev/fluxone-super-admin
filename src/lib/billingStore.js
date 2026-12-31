// Billing state for Super Admin, loaded from /api/super-admin/billing. Every screen reads from here,
// so a tier, plan or invoice saved on one screen shows on the others after the refresh.
// Actions return null on success or an error message, so screens can toast the result.
import { useEffect, useSyncExternalStore } from 'react'
import { api, download } from '@/lib/api'
import { LIMIT_FIELDS, withDerivedRoleLimits } from '@/lib/subscriptions'

const CYCLE_LABEL = { monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Yearly', one_time: 'One-time license' }
const CYCLE_KEY = { Monthly: 'monthly', Quarterly: 'quarterly', Yearly: 'yearly', 'One-time license': 'one_time' }
const INVOICE_TYPE = { subscription: 'Subscription', custom: 'Custom', enterprise: 'Enterprise License', manual: 'Manual' }
const INVOICE_STATUS = { upcoming: 'Upcoming', unpaid: 'Unpaid', overdue: 'Overdue', paid: 'Paid', cancelled: 'Cancelled' }
const DEFAULT_SETTINGS = { supportEmail: '', supportPhone: '', billingCurrency: 'PKR', paymentTermDays: 7, reminderBeforeDue: [7, 1], overdueAfter: [1, 7, 14] }

const EMPTY = { loaded: false, loading: false, error: null, tiers: [], defaultId: null, invoices: [], assignments: {}, settings: DEFAULT_SETTINGS, audit: [] }
let state = EMPTY
const listeners = new Set()
const commit = (next) => { state = next; listeners.forEach((l) => l()) }
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }
export const getBillingState = () => state

// ─── Mapping: API → screen shapes ────────────────────────────

const money = (v) => Number(v) || 0

function mapTier(t) {
  const enterprise = t.kind === 'enterprise'
  return {
    id: t.id,
    name: t.name,
    kind: t.kind === 'standard' ? 'standard' : 'custom',
    type: enterprise ? 'Enterprise License' : t.kind === 'custom' ? 'Custom Limits' : undefined,
    companyId: t.tenantId || undefined,
    companyName: t.companyName || undefined,
    description: t.description || '',
    price: money(t.price),
    billingCycle: CYCLE_LABEL[t.billingCycle] ?? null,
    status: t.status,
    limits: t.limits || {},
    companiesNow: t.companiesNow || 0,
    companiesEver: t.companiesEver || 0,
    licenseName: enterprise ? t.name : undefined,
    issuedAt: enterprise ? String(t.createdAt || '').slice(0, 16).replace('T', ' ') : undefined,
    whiteLabel: enterprise ? t.whiteLabel : undefined,
    provisioning: enterprise ? t.provisioningStatus : undefined,
  }
}

// Readable names for the billing email templates shown in the invoice's email log.
const EMAIL_LABEL = {
  issued: 'Invoice issued', upcoming: 'Upcoming invoice', due_today: 'Due today', overdue: 'Overdue',
  paid: 'Payment received', cancelled: 'Invoice cancelled', plan_changed: 'Plan changed', tier_changed: 'Plan updated',
  over_limit_started: 'Over limit: 48 hours to fix', over_limit_reminder: 'Over limit reminder', free_plan: 'Free plan', usage_warning: 'Usage warning',
}

// One invoice with its emails and history. The list does not include them, so the detail view loads this on open.
export async function fetchInvoiceDetail(uid) {
  const raw = await api.get(`/super-admin/billing/invoices/${uid}`)
  return mapInvoice(raw)
}

function mapInvoice(i) {
  return {
    id: i.displayId,
    uid: i.id,
    companyId: i.tenantId,
    companyName: i.companyName,
    plan: i.planName,
    type: INVOICE_TYPE[i.type] || i.type,
    periodFrom: i.periodStart || null,
    periodTo: i.periodEnd || null,
    issueDate: i.issueDate,
    dueDate: i.dueDate,
    amount: money(i.amount),
    currency: i.currency || 'PKR',
    status: INVOICE_STATUS[i.status] || i.status,
    lines: (Array.isArray(i.items) ? i.items : []).map((x) => ({ description: x.description, amount: money(x.amount) })),
    // Emails come from the invoice detail endpoint. The list endpoint does not send them, so this is empty until the detail loads.
    notifications: (Array.isArray(i.emails) ? i.emails : []).map((e) => ({
      template: EMAIL_LABEL[e.template] || e.template,
      status: e.status,
      sentTo: e.recipient || '—',
      sentAt: e.sentAt ? String(e.sentAt).replace('T', ' ').slice(0, 16) : '—',
      error: e.error || null,
    })),
    cancelReason: i.reason || null,
    paidAt: i.paidAt ? String(i.paidAt).slice(0, 10) : null,
    paymentMethod: i.paymentMethod || null,
    paymentReference: i.paymentReference || null,
    history: (Array.isArray(i.history) ? i.history : []).map((h) => ({
      at: h.createdAt ? String(h.createdAt).replace('T', ' ').slice(0, 16) : '—',
      by: h.actor || '—',
      from: h.oldValue?.status || h.action,
      to: h.newValue?.status || h.action,
    })),
  }
}

function mapAssignments(raw) {
  return Object.fromEntries(Object.entries(raw).map(([companyId, a]) => [companyId, {
    tierId: a.tierId,
    startedAt: a.startedAt,
    nextBillingDate: a.nextBillingDate,
    pending: a.pending,
    pendingTierChange: a.pendingTierChange || null,
    usage: a.usage || {},
    history: a.history || [],
  }]))
}

const summary = (v) => {
  if (v == null) return '—'
  if (typeof v !== 'object') return String(v)
  const parts = Object.entries(v).filter(([, x]) => x == null || typeof x !== 'object').map(([k, x]) => `${k}: ${x}`)
  return parts.length ? parts.join(', ') : '—'
}

function mapAudit(a) {
  return {
    at: String(a.createdAt || '').slice(0, 16).replace('T', ' '),
    by: a.actor,
    action: a.action,
    targetType: a.targetType,
    target: a.targetLabel || a.targetId || '—',
    oldValue: summary(a.oldValue),
    newValue: summary(a.newValue),
  }
}

// ─── Loading ─────────────────────────────────────────────────

export async function refreshBilling() {
  commit({ ...state, loading: true, error: null })
  try {
    const [std, custom, enterprise, invoices, assignments, settings, audit] = await Promise.all([
      api.get('/super-admin/billing/tiers?kind=standard'),
      api.get('/super-admin/billing/tiers?kind=custom'),
      api.get('/super-admin/billing/tiers?kind=enterprise'),
      api.get('/super-admin/billing/invoices?all=1'),
      api.get('/super-admin/billing/assignments'),
      api.get('/super-admin/billing/settings'),
      api.get('/super-admin/billing/audit'),
    ])
    const tiers = [...std, ...custom, ...enterprise].map(mapTier)
    const def = std.find((t) => t.isDefault)
    commit({
      loaded: true,
      loading: false,
      error: null,
      tiers,
      defaultId: def?.id ?? null,
      invoices: invoices.items.map(mapInvoice),
      assignments: mapAssignments(assignments),
      settings: {
        ...DEFAULT_SETTINGS,
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        billingCurrency: settings.currency,
        paymentTermDays: settings.paymentTermDays,
      },
      audit: audit.map(mapAudit),
    })
  } catch (err) {
    commit({ ...state, loading: false, loaded: true, error: err.message })
  }
}

// Screens call this once. Loads the state the first time it is needed.
export const useBilling = () => {
  const s = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    // Load on first use, and retry after a failed load (for example when the API was restarting).
    if ((!state.loaded || state.error) && !state.loading) refreshBilling()
  }, [])
  return s
}

// ─── Derived views (same shape the screens expect) ───────────

const tierOf = (s, id) => s.tiers.find((t) => t.id === id)

export function planFor(s, companyId) {
  const a = s.assignments[companyId]
  const tier = a && tierOf(s, a.tierId)
  if (!a || !tier) return null
  return {
    tierId: tier.id,
    name: tier.name,
    type: tier.kind === 'custom' ? tier.type : 'Standard',
    price: tier.price,
    billingCycle: tier.billingCycle,
    limits: tier.limits,
    currency: s.settings.billingCurrency,
    startedAt: a.startedAt,
    nextBillingDate: a.nextBillingDate,
    usage: a.usage ?? {},
    history: a.history,
    pending: a.pending,
    pendingTierChange: a.pendingTierChange || null,
    licenseName: tier.licenseName,
    issuedAt: tier.issuedAt,
    whiteLabel: tier.whiteLabel,
    provisioning: tier.provisioning,
  }
}

// On a tier = current plan, or a scheduled change to it (same rule as the server, Flow 7 A1).
export const companiesOnTier = (s, tierId) => Object.keys(s.assignments).filter((id) => s.assignments[id].tierId === tierId || s.assignments[id].pending?.tierId === tierId)
export const tierHasHistory = (s, id) => Object.values(s.assignments).some((a) => a.history?.some((h) => h.tierId === id))
export const tierNameFor = (s, id) => tierOf(s, id)?.name ?? '—'

// ─── Actions ─────────────────────────────────────────────────

// The screens' limit form: null = not included, {unlimited} or {value}. Backend wants every key, with 0 for not included.
function toApiLimits(limits = {}) {
  return withDerivedRoleLimits(Object.fromEntries(LIMIT_FIELDS.filter((f) => !f.derived).map((f) => {
    const l = limits[f.key]
    if (l?.unlimited) return [f.key, { unlimited: true }]
    if (l && l.value !== undefined) return [f.key, { value: Number(l.value) }]
    return [f.key, f.key === 'maxTotalEmployees' ? { unlimited: true } : { value: 0 }]
  })))
}

async function run(fn) {
  try {
    await fn()
    await refreshBilling()
    return null
  } catch (err) {
    return err.message || 'Something went wrong. Please try again.'
  }
}

const invoiceUid = (displayId) => state.invoices.find((i) => i.id === displayId)?.uid

export const billing = {
  // Standard tiers: create (id null) or edit. A tier's default and status are set after the save.
  saveTier(id, payload) {
    return run(async () => {
      const body = {
        name: payload.name,
        description: payload.description,
        price: payload.price,
        billingCycle: payload.billingCycle ? CYCLE_KEY[payload.billingCycle] : null,
        limits: toApiLimits(payload.limits),
      }
      let tierId = id
      if (id) {
        await api.patch(`/super-admin/billing/tiers/${id}`, body)
      } else {
        const created = await api.post('/super-admin/billing/tiers', { ...body, isDefault: payload.isDefault })
        tierId = created.id
        if (payload.status === 'inactive') await api.post(`/super-admin/billing/tiers/${tierId}/status`, { active: false })
      }
      if (payload.isDefault && state.defaultId !== tierId) {
        await api.post(`/super-admin/billing/tiers/${tierId}/default`)
      }
      if (id && payload.status) {
        const current = state.tiers.find((t) => t.id === id)?.status
        if (current !== payload.status) {
          await api.post(`/super-admin/billing/tiers/${id}/status`, { active: payload.status === 'active' })
        }
      }
    })
  },

  setTierStatus(id, active) {
    return run(() => api.post(`/super-admin/billing/tiers/${id}/status`, { active }))
  },

  setDefault(id) {
    return run(() => api.post(`/super-admin/billing/tiers/${id}/default`))
  },

  deleteTier(id) {
    return run(() => api.del(`/super-admin/billing/tiers/${id}`))
  },

  // The effective date is not sent: a paid plan always starts at the next billing date (D7).
  // Review before saving an edit to a standard tier: companies on it, and how many are already over a lowered limit.
  tierImpact(id, payload) {
    return api.post(`/super-admin/billing/tiers/${id}/impact`, {
      price: payload.price,
      billingCycle: payload.billingCycle ? CYCLE_KEY[payload.billingCycle] : null,
      limits: toApiLimits(payload.limits),
    })
  },

  cancelScheduledChange(companyId) {
    return run(() => api.post(`/super-admin/billing/companies/${companyId}/plan/cancel-scheduled`, {}))
  },

  assignPlan(companyId, tierId, options = {}) {
    return run(() => api.post(`/super-admin/billing/companies/${companyId}/plan`, { tierId, ...options }))
  },

  createCustomTier(companyId, payload, assignNow) {
    return run(() => api.post(`/super-admin/billing/companies/${companyId}/custom-tier`, {
      name: payload.name,
      description: payload.description,
      price: payload.price,
      billingCycle: payload.billingCycle ? CYCLE_KEY[payload.billingCycle] : null,
      limits: toApiLimits(payload.limits),
      assignNow: Boolean(assignNow),
    }))
  },

  // Enterprise licence: the milestones must add up to the fee. The contract PDF is required ({ name, data } base64).
  createEnterpriseLicense(companyId, d) {
    return run(() => api.post(`/super-admin/billing/companies/${companyId}/enterprise`, {
      licenseName: d.licenseName,
      fee: d.fee,
      licenseIssueDate: d.licenseIssueDate,
      milestones: d.milestones,
      deliveryType: d.deliveryType || null,
      contractPdf: d.contractPdf,
      ndaPdf: d.ndaPdf,
      limits: d.limits,
      effectiveFrom: d.effectiveFrom || 'immediate',
      startsAt: d.startsAt || null,
      productName: d.productName,
      domain: d.domain,
      brandColour: d.brandColour,
      environmentNotes: d.environmentNotes,
      logoUrl: d.logoUrl || null,
    }))
  },

  // Marks an invoice paid. The first milestone of a licence also needs the signed contract and the signed NDA ({ name, data } base64).
  // Returns the licence progress for a milestone invoice, including whether the next send date is needed.
  async markPaid(displayId, p) {
    try {
      const result = await api.post(`/super-admin/billing/invoices/${invoiceUid(displayId)}/paid`, {
        paidDate: p.paidDate, method: p.method, reference: p.reference, signedContract: p.signedContract || undefined, signedNda: p.signedNda || undefined,
      })
      await refreshBilling()
      return { error: null, license: result?.license ?? null }
    } catch (err) {
      return { error: err.message || 'Something went wrong. Please try again.', license: null }
    }
  },

  // Sets the send date of the next milestone, with optional prices for the unissued milestones (the last one is the remainder).
  scheduleMilestone(milestoneId, p) {
    return run(() => api.post(`/super-admin/billing/milestones/${milestoneId}/schedule`, {
      sendOn: p.sendOn, amounts: p.amounts || [], note: p.note,
    }))
  },

  licenses() {
    return api.get('/super-admin/billing/licenses')
  },
  // Flow 8.6: edit a live licence. Pass only the fields that change; a fee change rebalances the unissued milestones.
  updateLicense(tierId, p) {
    return run(() => api.patch(`/super-admin/billing/licenses/${tierId}`, p))
  },

  downloadLicenseFile(tierId, kind, filename) {
    return download(`/super-admin/billing/licenses/${tierId}/files/${kind}`, filename)
  },

  markUnpaid(displayId, reason) {
    return run(() => api.post(`/super-admin/billing/invoices/${invoiceUid(displayId)}/unpaid`, { reason }))
  },

  cancelInvoice(displayId, reason) {
    return run(() => api.post(`/super-admin/billing/invoices/${invoiceUid(displayId)}/cancel`, { reason }))
  },

  sendReminder(displayId) {
    return run(() => api.post(`/super-admin/billing/invoices/${invoiceUid(displayId)}/reminder`))
  },

  createManual({ companyId, description, amount, issueDate, dueDate }) {
    return run(() => api.post('/super-admin/billing/invoices', { tenantId: companyId, description, amount, issueDate, dueDate }))
  },

  saveSettings(settings) {
    return run(() => api.patch('/super-admin/billing/settings', {
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      paymentTermDays: settings.paymentTermDays,
    }))
  },
}
