import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, Ban, Building2, CheckCircle2, ClipboardCheck, Clock, Plus, RefreshCw, TriangleAlert } from 'lucide-react'
import { useStore, fieldLabel } from '@/store'
import { useFetch } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Avatar, CountUp, EmptyState, StatusBadge } from '@/components/ui/misc'
import { Reveal } from '@/components/ui/Reveal'
import { fmtDate, fmtDateTime } from '@/lib/utils'

const TONES = {
  purple: 'bg-accent text-primary',
  green: 'bg-emerald-50 text-emerald-700',
  red: 'bg-red-50 text-red-600',
  amber: 'bg-amber-50 text-amber-700',
}

function Kpi({ to, icon: Icon, tone, label, value, note }) {
  return (
    <Link to={to} className="surface group block p-5 transition-[box-shadow,translate,scale] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lift active:scale-[0.985]">
      <div className="flex items-start justify-between">
        <span className={`grid size-11 place-items-center rounded-2xl ${TONES[tone]}`}><Icon className="size-5" aria-hidden /></span>
        <ArrowUpRight className="size-4 text-slate-300 transition-[translate,color] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" aria-hidden />
      </div>
      <p className="mt-4 text-[13px] font-semibold text-muted-foreground">{label}</p>
      <CountUp value={value} className="mt-0.5 block text-4xl font-semibold tracking-tight" />
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </Link>
  )
}

function Donut({ active, blocked }) {
  const total = active + blocked || 1
  const r = 44, c = 2 * Math.PI * r
  const a = (active / total) * c
  return (
    <div className="relative size-40 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label={`${active} active and ${blocked} blocked companies`}>
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="13" className="stroke-red-500/90" />
        <motion.circle cx="60" cy="60" r={r} fill="none" strokeWidth="13" strokeLinecap="round" className="stroke-emerald-500"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - a }} transition={{ duration: 0.9, delay: 0.3, ease: [0.2, 0, 0, 1] }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div><CountUp value={active + blocked} className="block text-3xl font-semibold" /><span className="text-xs text-muted-foreground">companies</span></div>
      </div>
    </div>
  )
}

const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1)

export default function Dashboard() {
  const { profile, pendingCount, requestsTick } = useStore()
  const navigate = useNavigate()
  const { data, error, reload } = useFetch('/super-admin/dashboard')
  const { data: pend, reload: reloadPend } = useFetch('/super-admin/requests?status=pending&limit=3')
  useEffect(() => { document.title = 'Dashboard · Flux One Super Admin' }, [])
  useEffect(() => { if (requestsTick) reloadPend() }, [requestsTick]) // eslint-disable-line
  if (error && !data) return <EmptyState icon={TriangleAlert} title="Could not load the dashboard" body={error.message} action={<Button variant="secondary" onClick={reload}><RefreshCw className="size-4" aria-hidden />Try again</Button>} />
  if (!data) return <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard"><div className="surface h-44 animate-pulse" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="surface h-36 animate-pulse" />)}</div></div>

  const { total, active, blocked, newThisMonth, recent } = data
  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const pct = (n) => `${Math.round((n / (total || 1)) * 100)}% of all companies`
  const pending = pend?.items || []

  return (
    <div className="space-y-6">
      <Reveal>
        <section className="brand-gradient relative overflow-hidden rounded-3xl p-6 text-white shadow-[0_20px_40px_-20px_rgb(65_34_131/0.6)] sm:p-8">
          <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-64 rounded-full bg-white/10" />
          <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-fuchsia-300/20 blur-2xl" />
          <p className="relative text-sm font-medium text-white/75">{new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' }).format(now)}</p>
          <h1 className="relative mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{greeting}, {profile.name}</h1>
          <p className="relative mt-2 max-w-xl text-sm text-white/80 text-pretty">
            {pendingCount > 0 ? `${pendingCount} change requests are waiting for your review.` : 'You are all caught up.'} {blocked} of {total} companies are currently blocked.
          </p>
          <div className="relative mt-6 flex flex-wrap gap-2.5">
            <Button variant="secondary" onClick={() => navigate('/accounts?new=1')}><Plus className="size-4" aria-hidden />Add company</Button>
            <Button variant="ghost" className="bg-white/15 text-white hover:bg-white/25 hover:text-white" onClick={() => navigate('/requests?status=pending')}><ClipboardCheck className="size-4" aria-hidden />Review requests</Button>
          </div>
        </section>
      </Reveal>

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { to: '/accounts', icon: Building2, tone: 'purple', label: 'Total companies', value: total, note: `${newThisMonth} added this month` },
          { to: '/accounts?status=active', icon: CheckCircle2, tone: 'green', label: 'Active companies', value: active, note: pct(active) },
          { to: '/accounts?status=blocked', icon: Ban, tone: 'red', label: 'Blocked companies', value: blocked, note: pct(blocked) },
          { to: '/requests?status=pending', icon: Clock, tone: 'amber', label: 'Pending change requests', value: pendingCount, note: pendingCount ? 'Needs your review' : 'All caught up' },
        ].map((k, i) => <Reveal key={k.label} delay={0.1 + i * 0.1}><Kpi {...k} /></Reveal>)}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Reveal delay={0.5} className="min-w-0 xl:col-span-2">
          <section className="surface overflow-hidden" aria-labelledby="recent-h">
            <div className="flex items-center justify-between px-5 pt-5 pb-3 sm:px-6">
              <div><h2 id="recent-h" className="text-base font-semibold">Recent companies</h2><p className="text-[13px] text-muted-foreground">Newest accounts on the platform</p></div>
              <Link to="/accounts" className="rounded-lg px-2 py-1 text-[13px] font-semibold text-primary transition-colors hover:bg-accent">View all</Link>
            </div>
            <div className="relative overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="bg-muted/50 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <th className="px-5 py-3 sm:pl-6">Company</th><th className="hidden px-4 py-3 md:table-cell">Admin email</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 sm:pr-6"><span className="sr-only">Action</span></th>
                </tr></thead>
                <tbody>
                  {recent.map((c) => (
                    <tr key={c.id} className="border-t border-border/70 transition-colors duration-150 hover:bg-accent/30">
                      <td className="px-5 py-3 sm:pl-6"><div className="flex items-center gap-3"><Avatar name={c.name} size="sm" /><span className="font-semibold">{c.name}</span></div></td>
                      <td className="hidden max-w-[220px] truncate px-4 py-3 text-muted-foreground md:table-cell" title={c.admin.email}>{c.admin.email}</td>
                      <td className="tnum px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(c.createdAt)}</td>
                      <td className="px-4 py-3"><StatusBadge status={cap(c.status)} /></td>
                      <td className="px-5 py-3 text-right sm:pr-6"><Button variant="soft" size="sm" onClick={() => navigate(`/accounts/${c.id}`)} aria-label={`View ${c.name}`}>View</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </Reveal>

        <div className="min-w-0 space-y-6">
          <Reveal delay={0.6}>
            <section className="surface p-5 sm:p-6" aria-labelledby="health-h">
              <h2 id="health-h" className="text-base font-semibold">Account health</h2>
              <div className="mt-4 flex items-center gap-5">
                <Donut active={active} blocked={blocked} />
                <ul className="space-y-3 text-sm">
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600" aria-hidden /><span className="text-muted-foreground">Active</span><b className="tnum ml-auto pl-3">{active}</b></li>
                  <li className="flex items-center gap-2"><Ban className="size-4 text-red-600" aria-hidden /><span className="text-muted-foreground">Blocked</span><b className="tnum ml-auto pl-3">{blocked}</b></li>
                </ul>
              </div>
            </section>
          </Reveal>
          <Reveal delay={0.7}>
            <section className="surface p-5 sm:p-6" aria-labelledby="await-h">
              <div className="flex items-center justify-between"><h2 id="await-h" className="text-base font-semibold">Awaiting your review</h2><Link to="/requests?status=pending" className="rounded-lg px-2 py-1 text-[13px] font-semibold text-primary transition-colors hover:bg-accent">All</Link></div>
              {pending.length ? (
                <ul className="mt-3 -mx-2">
                  {pending.map((r) => (
                    <li key={r.id}>
                      <Link to="/requests?status=pending" className="flex items-start gap-3 rounded-xl p-2.5 transition-colors duration-150 hover:bg-accent/50">
                        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><Clock className="size-4" aria-hidden /></span>
                        <span className="min-w-0"><span className="block truncate text-sm font-semibold">{r.companyName}</span>
                          <span className="block truncate text-xs text-muted-foreground">{Object.keys(r.fields).map(fieldLabel).join(', ')} · {fmtDateTime(r.submittedAt)}</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-sm text-muted-foreground">Nothing waiting. Nice work.</p>}
            </section>
          </Reveal>
        </div>
      </div>
    </div>
  )
}
