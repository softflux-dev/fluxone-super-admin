import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { Building2, FilterX, Mail, MapPin, Phone, Plus, RefreshCw, SearchX, TriangleAlert } from 'lucide-react'
import { useDebounced, useFetch } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { SearchInput } from '@/components/ui/SearchInput'
import { parsePhone } from '@/components/ui/fields'
import { Avatar, DateRange, EmptyState, PageHeader, Pagination, Segmented, SkeletonRows, StatusBadge } from '@/components/ui/misc'
import { DataCard, FilterBar, RowActions, TableCard, stickyTd, stickyTh, td, th } from '@/components/ui/table'
import { AddCompanyDialog, BlockDialog, ResendLinkDialog } from '@/components/CompanyDialogs'
import { fmtDate } from '@/lib/utils'

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const companyPath = (company) => `/accounts/${company.ref || company.id}`
const where = (c) => [c.city, c.country].filter(Boolean).join(', ') || '—'
const phone = (p) => { if (!p) return '—'; const x = parsePhone(p); return `${x.dial} ${x.national}` }

export default function Accounts() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(['active', 'blocked'].includes(params.get('status')) ? params.get('status') : 'all')
  const [range, setRange] = useState({ from: '', to: '' })
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(8)
  const [adding, setAdding] = useState(params.get('new') === '1')
  const [blockTarget, setBlockTarget] = useState(null)
  const [resendTarget, setResendTarget] = useState(null)
  const search = useDebounced(q.trim())

  useEffect(() => { if (params.has('new') || params.has('status')) setParams({}, { replace: true }) }, []) // eslint-disable-line
  useEffect(() => { document.title = 'B2B Accounts · Flux One Super Admin' }, [])

  const path = useMemo(() => {
    const p = new URLSearchParams({ page, limit: perPage })
    if (search) p.set('q', search)
    if (status !== 'all') p.set('status', status)
    if (range.from) p.set('from', range.from)
    if (range.to) p.set('to', range.to)
    return `/super-admin/companies?${p}`
  }, [search, status, range, page, perPage])
  const { data, error, loading, reload } = useFetch(path)

  const items = data?.items || []
  const stats = data?.stats || { all: 0, active: 0, blocked: 0 }
  const total = data?.pagination.total ?? 0
  const filtered = search || status !== 'all' || range.from || range.to
  const reset = () => { setQ(''); setStatus('all'); setRange({ from: '', to: '' }); setPage(1) }
  const first = loading && !data
  const onFilter = (set) => (v) => { set(v); setPage(1) }
  const open = (c) => navigate(companyPath(c))
  const actions = (c) => ({
    subject: c.name,
    onView: () => open(c),
    onEdit: () => navigate(`${companyPath(c)}?edit=1`),
    onResend: c.passwordSet ? undefined : () => setResendTarget(c),
    onBlock: c.status === 'active' ? () => setBlockTarget(c) : undefined,
    onUnblock: c.status === 'blocked' ? () => setBlockTarget(c) : undefined,
  })

  return (
    <>
      <PageHeader title="B2B Accounts" description="Manage and control all company accounts on the Flux One platform."
        actions={<Button onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />Add company</Button>} />

      <FilterBar>
        <SearchInput label="Search companies" value={q} onChange={onFilter(setQ)} placeholder="Search companies" />
        <div className="max-w-full overflow-x-auto overscroll-x-contain">
          <Segmented id="acc-status" label="Filter by status" value={status} onChange={onFilter(setStatus)}
            options={[['all', 'All'], ['active', 'Active'], ['blocked', 'Blocked']].map(([value, label]) => ({ value, label: `${label} (${stats[value]})` }))} />
        </div>
        <div className="lg:ml-auto"><DateRange {...range} onChange={onFilter(setRange)} /></div>
        {filtered && <Button variant="ghost" size="sm" onClick={reset}><FilterX className="size-4" aria-hidden />Clear</Button>}
      </FilterBar>

      <TableCard title="List of companies" description="Registered company accounts, their admins, currency and access status" busy={loading && !!data}>
        {error && (
          <div role="alert" className="mx-4 mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-plum bg-accent p-3.5 text-[13px] font-medium sm:mx-5">
            <TriangleAlert className="size-4 shrink-0" aria-hidden /><span className="flex-1">{error.message}</span>
            <Button variant="secondary" size="sm" onClick={reload}><RefreshCw className="size-3.5" aria-hidden />Retry</Button>
          </div>
        )}

        {/* Mobile: card stack */}
        <div className="space-y-3 px-4 pb-4 md:hidden">
          {first ? <div className="h-24 animate-pulse rounded-xl bg-muted" /> : items.map((c) => (
            <DataCard key={c.id}>
              <div className="flex items-start gap-3">
                <Avatar name={c.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><Link to={companyPath(c)} className="block text-sm font-semibold break-words">{c.name}</Link><p className="mt-0.5 font-mono text-[11px] font-semibold tracking-wider text-accent-foreground">{c.ref}</p></div>
                    <div className="-mt-1 -mr-2 flex shrink-0 items-center gap-1"><StatusBadge status={cap(c.status)} /><RowActions {...actions(c)} /></div>
                  </div>
                  <p className="mt-1.5 flex items-start gap-1 text-xs text-muted-foreground"><MapPin className="mt-0.5 size-3 shrink-0" aria-hidden />{where(c)}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{c.admin.name} · {c.admin.email}</p>
                  {c.admin.ref && <p className="mt-0.5 font-mono text-[11px] font-semibold tracking-wider text-accent-foreground">{c.admin.ref}</p>}
                </div>
              </div>
            </DataCard>
          ))}
        </div>

        {/* Desktop: table */}
        <div className="relative hidden overflow-x-auto overscroll-x-contain md:block">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr>
              <th className={`${th} min-w-[11rem]`}>Company</th><th className={`${th} hidden min-w-[9rem] xl:table-cell`}>Location</th>
              <th className={`${th} min-w-[12rem]`}>Company admin</th><th className={`${th} hidden xl:table-cell`}>Currency</th><th className={th}>Status</th><th className={stickyTh}>Actions</th>
            </tr></thead>
            {first ? <tbody><SkeletonRows rows={6} cols={6} /></tbody> : (
              <motion.tbody key={path} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
                {items.map((c) => (
                  <tr key={c.id} className="group border-t border-border/70 transition-colors duration-150 hover:bg-muted">
                    <td className={td}>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={c.name} size="sm" />
                        <div className="min-w-0">
                          <Link to={companyPath(c)} className="block truncate text-sm font-semibold transition-colors hover:text-primary">{c.name}</Link>
                          <span className="block font-mono text-[11px] font-semibold tracking-wider text-accent-foreground select-all">{c.ref}</span>
                          <span className="text-[11px] whitespace-nowrap text-muted-foreground">{c.industry} · Est. {fmtDate(c.createdAt)}</span>
                        </div>
                      </div>
                    </td>
                    <td className={`${td} hidden text-xs text-zinc-600 xl:table-cell`}><div className="flex items-start gap-1"><MapPin className="mt-0.5 size-3.5 shrink-0 text-zinc-400" aria-hidden /><span className="line-clamp-2">{where(c)}</span></div></td>
                    <td className={td}>
                      <p className="truncate text-xs font-semibold">{c.admin.name}</p>
                      {c.admin.ref && <p className="font-mono text-[11px] font-semibold tracking-wider text-accent-foreground select-all">{c.admin.ref}</p>}
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground"><Mail className="size-3 shrink-0" aria-hidden /><span className="truncate" title={c.admin.email}>{c.admin.email}</span></p>
                      <p className="tnum flex items-center gap-1 text-[11px] whitespace-nowrap text-zinc-400"><Phone className="size-3 shrink-0" aria-hidden />{phone(c.admin.phone)}</p>
                      {!c.passwordSet && <span className="mt-1 inline-block rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold">Awaiting password</span>}
                    </td>
                    <td className={`${td} hidden xl:table-cell`}><span className="inline-flex rounded-lg bg-muted px-2 py-1 text-xs font-semibold">{c.currency}</span></td>
                    <td className={td}><StatusBadge status={cap(c.status)} /></td>
                    <td className={stickyTd}><RowActions {...actions(c)} /></td>
                  </tr>
                ))}
              </motion.tbody>
            )}
          </table>
        </div>

        {!first && !error && !items.length && (
          filtered
            ? <EmptyState icon={SearchX} title="No companies match your search" body="Try a different name, ID or email, or clear the filters." action={<Button variant="secondary" onClick={reset}><FilterX className="size-4" aria-hidden />Clear filters</Button>} />
            : <EmptyState icon={Building2} title="No companies yet" body="Create the first company account to get started." action={<Button onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />Add company</Button>} />
        )}
        {data && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={(n) => { setPerPage(n); setPage(1) }} />}
      </TableCard>

      <AddCompanyDialog open={adding} onClose={() => setAdding(false)} onCreated={() => { setPage(1); reload() }} />
      <BlockDialog company={blockTarget} onClose={() => setBlockTarget(null)} onDone={reload} />
      <ResendLinkDialog company={resendTarget} onClose={() => setResendTarget(null)} onDone={reload} />
    </>
  )
}
