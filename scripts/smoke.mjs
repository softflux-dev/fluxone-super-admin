// Read-only smoke test of everything the portal calls. Safe to run against staging or production:
// it signs in, reads, checks the shapes the screens rely on, then signs out. It creates and changes nothing.
//
//   SMOKE_API=https://<host>/api SMOKE_EMAIL=you@company.com SMOKE_PASSWORD=... npm run smoke
//
// The password is read from the environment only, so it never lands in a file or in shell history if you type it at the prompt line.
const API = (process.env.SMOKE_API || '').replace(/\/$/, '')
const { SMOKE_EMAIL: email, SMOKE_PASSWORD: password } = process.env
if (!API || !email || !password) {
  console.error('Set SMOKE_API (ending in /api), SMOKE_EMAIL and SMOKE_PASSWORD.')
  process.exit(2)
}

let passed = 0, failed = 0
const check = (ok, name, extra = '') => { ok ? passed++ : failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : extra ? `  (${extra})` : ''}`) }
const call = async (method, path, { body, token } = {}) => {
  const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => null)
  return { s: r.status, d: j?.data, e: j?.error }
}

console.log(`Smoke test against ${API}\n`)

// Sign-in
const bad = await call('POST', '/super-admin/auth/login', { body: { email, password: password + 'x' } })
check(bad.s === 401, 'Wrong password is refused (401)', bad.s)
const login = await call('POST', '/super-admin/auth/login', { body: { email, password } })
check(login.s === 200 && !!login.d?.token, 'Sign in works', login.s + ' ' + (login.e || ''))
if (!login.d?.token) { console.log('\nCannot continue without a session.'); process.exit(1) }
const token = login.d.token
check((await call('GET', '/super-admin/companies')).s === 401, 'Screens are closed without a session (401)')

// Profile
const me = await call('GET', '/super-admin/auth/me', { token })
check(me.s === 200 && me.d?.email?.toLowerCase() === email.toLowerCase(), 'Profile loads for the signed-in admin')

// Dashboard
const dash = await call('GET', '/super-admin/dashboard', { token })
const D = dash.d || {}
check(dash.s === 200 && [D.total, D.active, D.blocked, D.newThisMonth].every(Number.isInteger), 'Dashboard totals load')
check(D.total === D.active + D.blocked, 'Dashboard: active + blocked equals total', `${D.active}+${D.blocked} vs ${D.total}`)
check(Array.isArray(D.recent) && D.recent.length <= 6, 'Dashboard: recent companies list is present (max 6)')

// Companies
const list = await call('GET', '/super-admin/companies?page=1&limit=50', { token })
const items = list.d?.items || []
check(list.s === 200 && Array.isArray(items), 'Company list loads')
check(items.every((c) => /^[A-Z]{3}-CMP-\d{5}$/.test(c.ref)), 'Every company ID looks like ACM-CMP-00001', items.find((c) => !/^[A-Z]{3}-CMP-\d{5}$/.test(c.ref))?.ref)
check(new Set(items.map((c) => c.ref)).size === items.length, 'No two companies share an ID')
check(list.d?.stats?.all === D.total, 'Company list count matches the dashboard', `${list.d?.stats?.all} vs ${D.total}`)
if (items.length) {
  const one = items[items.length - 1]
  const byRef = await call('GET', `/super-admin/companies?q=${encodeURIComponent(one.ref)}`, { token })
  check(byRef.d?.items?.some((c) => c.id === one.id), 'Search by company ID finds the company')
  const detail = await call('GET', `/super-admin/companies/${one.id}`, { token })
  check(detail.s === 200 && detail.d?.ref === one.ref && !!detail.d?.admin?.email, 'Company detail loads with its admin')
  const hist = await call('GET', `/super-admin/companies/${one.id}/history`, { token })
  check(hist.s === 200 && Array.isArray(hist.d), 'Company history loads')
}
const blocked = await call('GET', '/super-admin/companies?status=blocked&limit=50', { token })
check(blocked.s === 200 && (blocked.d?.items || []).every((c) => c.status === 'blocked'), 'Blocked filter only returns blocked companies')

// Change requests
const reqs = await call('GET', '/super-admin/requests?limit=20', { token })
check(reqs.s === 200 && Array.isArray(reqs.d?.items) && reqs.d?.counts, 'Change request list and counts load')
const pending = await call('GET', '/super-admin/requests?status=pending&limit=3', { token })
check(pending.s === 200 && (pending.d?.items || []).every((r) => r.status === 'pending'), 'Pending filter only returns pending requests')

// Live badge stream
const ctl = new AbortController()
const t = setTimeout(() => ctl.abort(), 4000)
try {
  const live = await fetch(API + '/super-admin/events', { headers: { authorization: `Bearer ${token}` }, signal: ctl.signal })
  check(live.status === 200 && (live.headers.get('content-type') || '').includes('text/event-stream'), 'Live badge stream opens')
  const first = new TextDecoder().decode((await live.body.getReader().read()).value || new Uint8Array())
  check(first.includes('event: requests'), 'Live badge stream sends the pending count straight away')
} catch (e) { check(false, 'Live badge stream opens', e.message) }
clearTimeout(t); ctl.abort()

// Sign out
check((await call('POST', '/super-admin/auth/logout', { token })).s === 200, 'Sign out works')
check((await call('GET', '/super-admin/auth/me', { token })).s === 401, 'The old session no longer works after sign out (401)')

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
