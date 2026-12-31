import { CompanyAvatar } from '@/components/shared/CompanyAvatar'
import { filterControl, filterLabel } from '@/components/shared/DateRangeFields'
import { COUNTRIES, INDUSTRIES } from '@/lib/data'
import { DataCard, ResponsiveDataShell } from '@/components/shared/ResponsiveDataShell'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { Building2, FilterX, Mail, MapPin, Phone, Plus, RefreshCw, SearchX, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { useDebounced, useFetch } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { RowActions } from '@/components/shared/RowActions'
import { SearchStatusFilters } from '@/components/shared/SearchStatusFilters'
import { parsePhone } from '@/components/ui/fields'
import { EmptyState, PageHeader, SkeletonRows, StatusBadge, TablePagination } from '@/components/ui/misc'
import { Table, TableCard, TableCell, TableHead, TableRow } from '@/components/ui/table'
import { CompanyPlanChip } from '@/components/PlanSection'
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
  const [industry, setIndustry] = useState('')
  const [country, setCountry] = useState('')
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
    if (industry) p.set('industry', industry)
    if (country) p.set('country', country)
    if (range.from) p.set('from', range.from)
    if (range.to) p.set('to', range.to)
    return `/super-admin/companies?${p}`
  }, [search, status, industry, country, range, page, perPage])
  const { data, error, loading, reload } = useFetch(path)

  const items = data?.items || []
  const stats = data?.stats || { all: 0, active: 0, blocked: 0 }
  const total = data?.pagination?.total ?? 0
  const filtered = search || status !== 'all' || industry || country || range.from || range.to
  const reset = () => { setQ(''); setStatus('all'); setIndustry(''); setCountry(''); setRange({ from: '', to: '' }); setPage(1) }
  const first = loading && !data
  const onFilter = (set) => (v) => { set(v); setPage(1) }
  const open = (c) => navigate(companyPath(c))
  const actions = (c) => ({
    subject: c.name,
    onView: () => open(c),
    extra: [{
      label: 'Create custom tier',
      icon: SlidersHorizontal,
      tone: 'primary',
      onClick: () => navigate(`/accounts/${c.id}?custom=1`),
    }],
    onEdit: () => navigate(`${companyPath(c)}?edit=1`),
    onResend: c.passwordSet ? undefined : () => setResendTarget(c),
    onBlock: c.status === 'active' ? () => setBlockTarget(c) : undefined,
    onUnblock: c.status === 'blocked' ? () => setBlockTarget(c) : undefined,
  })

  return (
    <>
      <PageHeader className="mb-6" title="B2B Accounts" description="Manage and control all company accounts on the Flux One platform."
        actions={<Button onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />Add company</Button>} />

      <SearchStatusFilters
        searchLabel="Search companies"
        q={q}
        onSearchChange={onFilter(setQ)}
        status={status}
        onStatusChange={onFilter(setStatus)}
        options={[['all', 'All'], ['active', 'Active'], ['blocked', 'Blocked']].map(([value, label]) => ({ value, label: `${label} (${stats[value]})` }))}
        range={range}
        onDateChange={onFilter(setRange)}
        onClear={filtered ? reset : undefined}
      >
        <label className={filterLabel}>
          <span>Industry</span>
          <select className={filterControl} value={industry} onChange={(event) => onFilter(setIndustry)(event.target.value)}>
            <option value="">All industries</option>
            {INDUSTRIES.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label className={filterLabel}>
          <span>Country</span>
          <select className={filterControl} value={country} onChange={(event) => onFilter(setCountry)(event.target.value)}>
            <option value="">All countries</option>
            {COUNTRIES.map(({ iso, name }) => <option key={iso} value={name}>{name}</option>)}
          </select>
        </label>
      </SearchStatusFilters>

      <TableCard title="List of companies" description="Registered company accounts, their admins, currency and access status" busy={loading && !!data}>
        {error && (
          <div role="alert" className="mx-4 mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-plum bg-accent p-3.5 text-[13px] font-medium sm:mx-5">
            <TriangleAlert className="size-4 shrink-0" aria-hidden /><span className="flex-1">{error.message}</span>
            <Button variant="secondary" size="sm" onClick={reload}><RefreshCw className="size-3.5" aria-hidden />Retry</Button>
          </div>
        )}

        <ResponsiveDataShell mobile={<>
          {first ? <div className="h-24 animate-pulse rounded-xl bg-muted" /> : items.map((c) => (
            <DataCard key={c.id}>
              <div className="flex items-start gap-3">
                <CompanyAvatar name={c.name} fallbackSrc={c.admin?.image} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><Link to={companyPath(c)} className="block text-sm font-semibold break-words">{c.name}</Link><p className="mt-0.5 font-mono text-[11px] font-semibold tracking-wider text-accent-foreground">{c.ref}</p></div>
                    <StatusBadge status={cap(c.status)} />
                  </div>
                  <p className="mt-1.5 flex items-start gap-1 text-xs text-muted-foreground"><MapPin className="mt-0.5 size-3 shrink-0" aria-hidden />{where(c)}</p>
                  <p className="ml-4 text-xs text-muted-foreground">Created {fmtDate(c.createdAt)}</p>
                  {c.industry && <p className="mt-1 text-xs text-muted-foreground">Industry: {c.industry}</p>}
                  <div className="mt-1.5"><CompanyPlanChip companyId={c.id} /></div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{c.admin.name} · {c.admin.email}</p>
                  {c.admin.ref && <p className="mt-0.5 font-mono text-[11px] font-semibold tracking-wider text-accent-foreground">{c.admin.ref}</p>}
                </div>
              </div>
              <div className="mt-2 flex justify-end border-t border-border pt-2"><RowActions {...actions(c)} /></div>
            </DataCard>
          ))}
        </>} desktop={
          <Table className="min-w-[800px] text-sm">
            <thead><tr>
              <TableHead className="min-w-[11rem]">Company</TableHead><TableHead className="min-w-[9rem]">Location</TableHead>
              <TableHead>Industry</TableHead>
              <TableHead className="min-w-[12rem]">Company admin</TableHead><TableHead className="hidden xl:table-cell">Currency</TableHead><TableHead>Plan</TableHead><TableHead>Status</TableHead><TableHead sticky>Actions</TableHead>
            </tr></thead>
            {first ? <tbody><SkeletonRows rows={6} cols={7} /></tbody> : (
              <motion.tbody key={path} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
                {items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <CompanyAvatar name={c.name} fallbackSrc={c.admin?.image} />
                        <div className="min-w-0">
                          <Link to={companyPath(c)} className="block truncate text-sm font-semibold transition-colors hover:text-primary">{c.name}</Link>
                          <span className="block font-mono text-[11px] font-semibold tracking-wider text-accent-foreground select-all">{c.ref}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div className="flex items-start gap-1">
                        <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        <span className="line-clamp-2">{where(c)}</span>
                      </div>
                      <p className="mt-1 ml-[18px] text-[11px] whitespace-nowrap">Created {fmtDate(c.createdAt)}</p>
                    </TableCell>
                    <TableCell className="text-xs">{c.industry || '—'}</TableCell>
                    <TableCell>
                      <p className="truncate text-xs font-semibold">{c.admin.name}</p>
                      {c.admin.ref && <p className="font-mono text-[11px] font-semibold tracking-wider text-accent-foreground select-all">{c.admin.ref}</p>}
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground"><Mail className="size-3 shrink-0" aria-hidden /><span className="truncate" title={c.admin.email}>{c.admin.email}</span></p>
                      <p className="tnum flex items-center gap-1 text-[11px] whitespace-nowrap text-zinc-400"><Phone className="size-3 shrink-0" aria-hidden />{phone(c.admin.phone)}</p>
                      {!c.passwordSet && <span className="mt-1 inline-block rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold">Awaiting password</span>}
                    </TableCell>
                    <TableCell className="hidden xl:table-cell"><span className="inline-flex rounded-lg bg-muted px-2 py-1 text-xs font-semibold">{c.currency}</span></TableCell>
                    <TableCell><CompanyPlanChip companyId={c.id} /></TableCell>
                    <TableCell><StatusBadge status={cap(c.status)} /></TableCell>
                    <TableCell sticky><RowActions {...actions(c)} /></TableCell>
                  </TableRow>
                ))}
              </motion.tbody>
            )}
          </Table>
        } />

        {!first && !error && !items.length && (
          filtered
            ? <EmptyState icon={SearchX} title="No companies match your search" body="Try a different name, ID or email, or clear the filters." action={<Button variant="secondary" onClick={reset}><FilterX className="size-4" aria-hidden />Clear filters</Button>} />
            : <EmptyState icon={Building2} title="No companies yet" body="Create the first company account to get started." action={<Button onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />Add company</Button>} />
        )}
        {data && <TablePagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={(n) => { setPerPage(n); setPage(1) }} />}
      </TableCard>

      <AddCompanyDialog open={adding} onClose={() => setAdding(false)} onCreated={(c, opts) => {
        setPage(1)
        reload()
        if (opts?.customPlan) navigate(`/accounts/${c.id}?tab=subscription&custom=1`)
      }} />
      <BlockDialog company={blockTarget} onClose={() => setBlockTarget(null)} onDone={reload} />
      <ResendLinkDialog company={resendTarget} onClose={() => setResendTarget(null)} onDone={reload} />
    </>
  )
}
