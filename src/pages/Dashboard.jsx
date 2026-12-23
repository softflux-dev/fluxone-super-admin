import { DashboardStatCard } from '@/components/shared/DashboardStatCard'
import { CompanyAvatar } from '@/components/shared/CompanyAvatar'
import { Table, TableCell, TableHead, TableRow } from '@/components/ui/table'
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ban, Building2, CheckCircle2, ClipboardCheck, Clock, Plus, RefreshCw, TriangleAlert } from 'lucide-react'
import { useStore, fieldLabel } from '@/store'
import { useFetch } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { RowActions } from '@/components/shared/RowActions'
import { EmptyState, PageHeader, StatusBadge } from '@/components/ui/misc'
import { Reveal } from '@/components/ui/Reveal'
import { fmtDate, formatDateTime } from '@/lib/utils'

const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1)

export default function Dashboard() {
  const { profile, pendingCount, requestsTick } = useStore()
  const navigate = useNavigate()
  const { data, error, reload } = useFetch('/super-admin/dashboard')
  const { data: pend, reload: reloadPend } = useFetch('/super-admin/requests?status=pending&limit=3')
  useEffect(() => { document.title = 'Dashboard · Flux One Super Admin' }, [])
  useEffect(() => { if (requestsTick) reloadPend() }, [requestsTick]) // eslint-disable-line
  if (error && !data) return <EmptyState icon={TriangleAlert} title="Could not load the dashboard" body={error.message} action={<Button variant="secondary" onClick={reload}><RefreshCw className="size-4" aria-hidden />Try again</Button>} />
  if (!data) return <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard"><div className="surface h-24 animate-pulse" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="surface h-28 animate-pulse" />)}</div></div>

  const { total, active, blocked, newThisMonth, recent } = data
  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const pct = (n) => `${Math.round((n / (total || 1)) * 100)}% of all companies`
  const pending = pend?.items || []

  return (
    <div className="space-y-6">
      <Reveal>
        <PageHeader
          eyebrow={new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' }).format(now)}
          title={`${greeting}, ${profile.name}`}
          description={pendingCount === 0 ? 'You are all caught up.' : undefined}
        />
      </Reveal>

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { to: '/accounts', icon: Building2, label: 'Total companies', value: total, tint: 'from-purple-50/60 dark:from-purple-950/25', note: `${newThisMonth} added this month` },
          { to: '/accounts?status=active', icon: CheckCircle2, label: 'Active companies', value: active, tint: 'from-emerald-50/60 dark:from-emerald-950/25', note: pct(active) },
          { to: '/accounts?status=blocked', icon: Ban, label: 'Blocked companies', value: blocked, tint: 'from-rose-50/60 dark:from-rose-950/25', note: pct(blocked) },
          { to: '/requests?status=pending', icon: Clock, label: 'Pending change requests', value: pendingCount, tint: 'from-amber-50/60 dark:from-amber-950/25', note: pendingCount ? 'Needs your review' : 'All caught up' },
        ].map((k, i) => <Reveal key={k.label} delay={0.05 + i * 0.07} className="h-full"><DashboardStatCard {...k} /></Reveal>)}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Reveal delay={0.3} className="min-w-0 xl:col-span-2">
          <section className="surface overflow-hidden" aria-labelledby="recent-h">
            <div className="flex items-center justify-between px-5 pt-5 pb-3 sm:px-6">
              <div><h2 id="recent-h" className="text-base font-semibold">Recent companies</h2><p className="text-[13px] text-muted-foreground">Newest accounts on the platform</p></div>
              <Link to="/accounts" className="rounded-lg px-2 py-1 text-[13px] font-semibold text-primary transition-colors hover:bg-muted">View all</Link>
            </div>
            <div className="relative overflow-x-auto overscroll-x-contain">
              <Table className="min-w-[640px]">
                <thead><tr>
                  <TableHead className="px-5 py-3 sm:pl-6">Company</TableHead><TableHead className="hidden px-4 py-3 md:table-cell">Admin email</TableHead><TableHead className="px-4 py-3">Industry</TableHead><TableHead className="px-4 py-3">Created</TableHead><TableHead className="px-4 py-3">Status</TableHead><TableHead className="px-5 py-3 sm:pr-6"><span className="sr-only">Action</span></TableHead>
                </tr></thead>
                <tbody>
                  {recent.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="px-5 py-3 sm:pl-6"><div className="flex items-center gap-3"><CompanyAvatar name={c.name} fallbackSrc={c.admin?.image} /><span><span className="block font-semibold">{c.name}</span><span className="block font-mono text-[11px] font-semibold tracking-wider text-accent-foreground">{c.ref}</span></span></div></TableCell>
                      <TableCell className="hidden max-w-[220px] truncate px-4 py-3 text-muted-foreground md:table-cell" title={c.admin.email}>{c.admin.email}</TableCell>
                      <TableCell className="px-4 py-3 text-muted-foreground">{c.industry || '—'}</TableCell>
                      <TableCell className="tnum px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(c.createdAt)}</TableCell>
                      <TableCell className="px-4 py-3"><StatusBadge status={cap(c.status)} /></TableCell>
                      <TableCell className="px-5 py-3 text-right sm:pr-6"><RowActions subject={c.name} onView={() => navigate(`/accounts/${c.ref || c.id}`)} /></TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </Table>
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
                    <Link to={`/requests?status=pending&request=${encodeURIComponent(r.id)}`} className="flex items-start gap-3 rounded-xl p-2.5 transition-colors duration-150 hover:bg-muted">
                      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground"><Clock className="size-4" aria-hidden /></span>
                      <span className="min-w-0"><span className="block truncate text-sm font-semibold">{r.companyName}</span>
                        <span className="block truncate text-xs text-muted-foreground">{Object.keys(r.fields).map(fieldLabel).join(', ')} · {formatDateTime(r.submittedAt)}</span></span>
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
