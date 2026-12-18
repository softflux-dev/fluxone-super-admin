import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Ban, Building2, CheckCircle2, ClipboardCheck, Clock, Plus, RefreshCw, TriangleAlert } from 'lucide-react'
import { useStore, fieldLabel } from '@/store'
import { useFetch } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Avatar, CountUp, EmptyState, StatusBadge } from '@/components/ui/misc'
import { Reveal } from '@/components/ui/Reveal'
import { fmtDate, fmtDateTime } from '@/lib/utils'

function Kpi({ to, icon: Icon, label, value, note }) {
  return (
    <Link to={to} className="surface group block p-5 transition-[border-color,translate,scale] duration-200 ease-out hover:border-zinc-300 active:scale-[0.985]">
      <div className="flex items-start justify-between">
        <span className="grid size-10 place-items-center rounded-xl bg-muted text-foreground"><Icon className="size-5" aria-hidden /></span>
        <ArrowUpRight className="size-4 text-zinc-300 transition-colors duration-200 group-hover:text-foreground" aria-hidden />
      </div>
      <p className="mt-4 text-[13px] font-medium text-muted-foreground">{label}</p>
      <CountUp value={value} className="mt-0.5 block text-3xl font-semibold tracking-tight" />
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </Link>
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
  if (!data) return <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard"><div className="surface h-24 animate-pulse" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="surface h-36 animate-pulse" />)}</div></div>

  const { total, active, blocked, newThisMonth, recent } = data
  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const pct = (n) => `${Math.round((n / (total || 1)) * 100)}% of all companies`
  const pending = pend?.items || []

  return (
    <div className="space-y-6">
      <Reveal>
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' }).format(now)}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-[28px]">{greeting}, {profile.name}</h1>
            <p className="mt-1.5 max-w-xl text-sm text-muted-foreground text-pretty">
              {pendingCount > 0 ? `${pendingCount} change request${pendingCount === 1 ? ' is' : 's are'} waiting for your review.` : 'You are all caught up.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" onClick={() => navigate('/requests?status=pending')}><ClipboardCheck className="size-4" aria-hidden />Review requests</Button>
            <Button onClick={() => navigate('/accounts?new=1')}><Plus className="size-4" aria-hidden />Add company</Button>
          </div>
        </section>
      </Reveal>

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { to: '/accounts', icon: Building2, label: 'Total companies', value: total, note: `${newThisMonth} added this month` },
          { to: '/accounts?status=active', icon: CheckCircle2, label: 'Active companies', value: active, note: pct(active) },
          { to: '/accounts?status=blocked', icon: Ban, label: 'Blocked companies', value: blocked, note: pct(blocked) },
          { to: '/requests?status=pending', icon: Clock, label: 'Pending change requests', value: pendingCount, note: pendingCount ? 'Needs your review' : 'All caught up' },
        ].map((k, i) => <Reveal key={k.label} delay={0.05 + i * 0.07}><Kpi {...k} /></Reveal>)}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Reveal delay={0.3} className="min-w-0 xl:col-span-2">
          <section className="surface overflow-hidden" aria-labelledby="recent-h">
            <div className="flex items-center justify-between px-5 pt-5 pb-3 sm:px-6">
              <div><h2 id="recent-h" className="text-base font-semibold">Recent companies</h2><p className="text-[13px] text-muted-foreground">Newest accounts on the platform</p></div>
              <Link to="/accounts" className="rounded-lg px-2 py-1 text-[13px] font-semibold text-primary transition-colors hover:bg-muted">View all</Link>
            </div>
            <div className="relative overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="bg-zinc-100 text-left text-xs font-semibold text-zinc-600">
                  <th className="px-5 py-3 sm:pl-6">Company</th><th className="hidden px-4 py-3 md:table-cell">Admin email</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 sm:pr-6"><span className="sr-only">Action</span></th>
                </tr></thead>
                <tbody>
                  {recent.map((c) => (
                    <tr key={c.id} className="border-t border-border transition-colors duration-150 hover:bg-muted/60">
                      <td className="px-5 py-3 sm:pl-6"><div className="flex items-center gap-3"><Avatar name={c.name} size="sm" /><span><span className="block font-semibold">{c.name}</span><span className="block font-mono text-[11px] font-semibold tracking-wider text-accent-foreground">{c.ref}</span></span></div></td>
                      <td className="hidden max-w-[220px] truncate px-4 py-3 text-muted-foreground md:table-cell" title={c.admin.email}>{c.admin.email}</td>
                      <td className="tnum px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(c.createdAt)}</td>
                      <td className="px-4 py-3"><StatusBadge status={cap(c.status)} /></td>
                      <td className="px-5 py-3 text-right sm:pr-6"><Button variant="soft" size="sm" onClick={() => navigate(`/accounts/${c.ref || c.id}`)} aria-label={`View ${c.name}`}>View</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </Reveal>

        <Reveal delay={0.4} className="min-w-0">
          <section className="surface p-5 sm:p-6" aria-labelledby="await-h">
            <div className="flex items-center justify-between"><h2 id="await-h" className="text-base font-semibold">Awaiting your review</h2><Link to="/requests?status=pending" className="rounded-lg px-2 py-1 text-[13px] font-semibold text-primary transition-colors hover:bg-muted">All</Link></div>
            {pending.length ? (
              <ul className="mt-3 -mx-2">
                {pending.map((r) => (
                  <li key={r.id}>
                    <Link to="/requests?status=pending" className="flex items-start gap-3 rounded-xl p-2.5 transition-colors duration-150 hover:bg-muted">
                      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground"><Clock className="size-4" aria-hidden /></span>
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
  )
}
