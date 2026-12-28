import { CompanyAvatar } from '@/components/shared/CompanyAvatar'
import { filterControl, filterLabel } from '@/components/shared/DateRangeFields'
import { DataCard, ResponsiveDataShell } from '@/components/shared/ResponsiveDataShell'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Check, ClipboardCheck, FilterX, RefreshCw, SearchX, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { useStore, fieldLabel } from '@/store'
import { api, useDebounced, useFetch } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Table, TableCard, TableCell, TableHead, TableRow } from '@/components/ui/table'
import { RowActions } from '@/components/shared/RowActions'
import { SearchStatusFilters } from '@/components/shared/SearchStatusFilters'
import { TextAreaField } from '@/components/ui/fields'
import { EmptyState, PageHeader, SkeletonRows, StatusBadge, TablePagination } from '@/components/ui/misc'
import { ErrorNote } from '@/components/CompanyDialogs'
import { formatDateTime } from '@/lib/utils'

const FIELDS = ['name', 'email', 'phone', 'designation', 'image']
const STATUSES = ['all', 'pending', 'approved', 'rejected', 'cancelled']
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const refOf = ({ id, ref }) => [id, ref].find((value) => /^[A-Z]{3}-[A-Z]{3}-\d{5}$/.test(value)) || '—'

function FieldValueText({ value, className = '' }) {
  const [expanded, setExpanded] = useState(false)
  const text = value == null ? '' : String(value)
  const isLong = text.length > 90 || text.includes('\n')

  if (!text.trim()) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <span className="inline-flex min-w-0 flex-col items-start gap-1">
      <span
        title={text}
        className={`break-words [overflow-wrap:anywhere] whitespace-pre-wrap ${expanded ? '' : 'line-clamp-3'} ${className}`}
      >
        {text}
      </span>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-[11px] font-medium text-primary hover:underline"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </span>
  )
}

function ViewDialog({ req, onClose, onApprove, onReject }) {
  if (!req) return <Dialog open={false} onClose={onClose} title="" />
  const pending = req.status === 'pending'
  return (
    <Dialog open onClose={onClose} size="md" title={`Request ${refOf(req)}`} description={`Submitted ${formatDateTime(req.submittedAt)}`}
      footer={pending ? <>
        <Button variant="danger" onClick={onReject}><X className="size-4" aria-hidden />Reject</Button>
        <Button variant="success" onClick={onApprove}><Check className="size-4" aria-hidden />Approve</Button>
      </> : <Button variant="secondary" onClick={onClose}>Close</Button>}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-muted p-3.5">
          <CompanyAvatar fallbackSrc={req.adminImage} name={req.companyName} />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{req.companyName}</p><p className="truncate text-xs text-muted-foreground">{req.adminName} · {req.adminEmail}</p></div>
          <StatusBadge status={cap(req.status)} />
        </div>
        <ul className="space-y-3">
          {Object.entries(req.fields).map(([k, f]) => {
            const hasFrom = Boolean(f?.from && String(f.from).trim())
            const hasTo = Boolean(f?.to && String(f.to).trim())
            if (k !== 'image' && !hasFrom && !hasTo) return null

            return (
              <li key={k} className="min-w-0 rounded-xl border border-border p-4">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{fieldLabel(k)}</p>
                <div className="mt-2 flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
                  {k === 'image' ? (
                    <>
                      <div className="flex items-center gap-2 rounded-lg bg-muted px-2.5 py-1.5 text-muted-foreground">
                        <span className="text-xs font-medium">Previous:</span>
                        {hasFrom ? <img src={f.from} alt="Previous photo" className="size-14 rounded-full object-cover outline -outline-offset-1 outline-black/10" /> : <span>—</span>}
                      </div>
                      <ArrowRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
                      <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-accent px-2.5 py-1.5 font-semibold text-accent-foreground">
                        <span className="text-xs font-medium">New:</span>
                        {hasTo ? <img src={f.to} alt="New photo" className="size-14 rounded-full object-cover outline -outline-offset-1 outline-black/10" /> : <span>—</span>}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0 rounded-lg bg-muted px-2.5 py-1.5 text-muted-foreground">
                        <span className="mr-1.5 text-xs font-medium">Previous:</span>
                        <FieldValueText value={f.from} />
                      </div>
                      <ArrowRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
                      <div className="min-w-0 rounded-lg border border-primary/30 bg-accent px-2.5 py-1.5 font-semibold text-accent-foreground">
                        <span className="mr-1.5 text-xs font-medium">New:</span>
                        <FieldValueText value={f.to} />
                      </div>
                    </>
                  )}
                </div>
                {f.reason && <p className="mt-2.5 text-[13px] text-muted-foreground"><b className="font-semibold text-foreground">Reason:</b> {f.reason}</p>}
                {k === 'email' && (
                  <p className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${req.emailVerified ? 'border border-border bg-white' : 'bg-muted'}`}>
                    <ShieldCheck className="size-3.5" aria-hidden />{req.emailVerified ? 'New email OTP verified' : 'New email not verified'}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
        {pending && req.fields.email && <p className="rounded-xl bg-muted p-3.5 text-sm">Approving an email change signs the Company Admin out of every device and emails the old and new address.</p>}
        {req.rejectReason && <p className="rounded-xl bg-muted p-3.5 text-sm"><b>Rejection reason:</b> {req.rejectReason}</p>}
      </div>
    </Dialog>
  )
}

function ApproveDialog({ req, onClose, onDone }) {
  const { toast } = useStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { setBusy(false); setError('') }, [req])
  const confirm = async () => {
    setBusy(true); setError('')
    try { await api.post(`/super-admin/requests/${req.id}/approve`); toast('success', 'Change request approved. Details have been updated.'); onDone(); onClose() }
    catch { setError('Unable to approve request. Please try again.'); setBusy(false) }
  }
  return (
    <Dialog open={!!req} onClose={onClose} busy={busy} size="sm" title="Approve this request?" description={req ? `${refOf(req)} · ${req.companyName}` : ''}
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button variant="success" loading={busy} onClick={confirm}>Approve request</Button></>}>
      <p className="text-sm text-muted-foreground text-pretty">{req?.fields.email
        ? 'The new details are applied now. Because the login email changes, the Company Admin is signed out of every device and both addresses are emailed.'
        : 'The new details are applied now and the Company Admin is notified by email.'}</p>
      <ErrorNote>{error}</ErrorNote>
    </Dialog>
  )
}

function RejectDialog({ req, onClose, onDone }) {
  const { toast } = useStore()
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setReason(''); setError(''); setBusy(false) }, [req])
  const confirm = async () => {
    const trimmedReason = reason.trim()
    if (!trimmedReason) return setError('Please enter a rejection reason before confirming.')
    if (trimmedReason.length < 5) return setError('Give the Company Admin a reason (5+ characters).')
    setBusy(true)
    try { await api.post(`/super-admin/requests/${req.id}/reject`, { reason: trimmedReason }); toast('success', 'Change request rejected. Reason sent to Company Admin.'); onDone(); onClose() }
    catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <Dialog open={!!req} onClose={onClose} busy={busy} size="sm" title="Reject this request?" description={req ? `${refOf(req)} · ${req.companyName}` : ''}
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button variant="danger" loading={busy} onClick={confirm}>Reject request</Button></>}>
      <TextAreaField data-autofocus label="Reason" required value={reason} max={300} error={error} placeholder="Explain why this request can’t be approved"
        onChange={(e) => { setReason(e.target.value); setError('') }} />
    </Dialog>
  )
}

function RequestFieldBadges({ fields }) {
  return Object.keys(fields).map((key) => (
    <span key={key} className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      {fieldLabel(key)}
    </span>
  ))
}

export default function Requests() {
  const { requestsTick, setRequestsViewed } = useStore()
  const [params, setParams] = useSearchParams()
  const [selectedRequestId, setSelectedRequestId] = useState(params.get('request'))
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(STATUSES.includes(params.get('status')) ? params.get('status') : 'all')
  const [range, setRange] = useState({ from: '', to: '' })
  const [field, setField] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(8)
  const [viewing, setViewing] = useState(null)
  const [approving, setApproving] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const search = useDebounced(q.trim())
  useEffect(() => {
    setRequestsViewed(true)
    return () => setRequestsViewed(false)
  }, [setRequestsViewed])
  useEffect(() => { document.title = 'Change Requests · Flux One Super Admin' }, [])
  useEffect(() => { if (params.has('status') || params.has('request')) setParams({}, { replace: true }) }, []) // eslint-disable-line

  const path = useMemo(() => {
    const p = new URLSearchParams({ page, limit: perPage })
    if (search) p.set('q', search)
    if (status !== 'all') p.set('status', status)
    if (field) p.set('field', field)
    if (range.from) p.set('from', range.from)
    if (range.to) p.set('to', range.to)
    return `/super-admin/requests?${p}`
  }, [search, status, field, range, page, perPage])
  const { data, error, loading, reload } = useFetch(path)
  // A live push (new, cancelled or decided request) refreshes the open list.
  useEffect(() => { if (requestsTick) reload() }, [requestsTick]) // eslint-disable-line

  const items = data?.items || []
  useEffect(() => {
    if (!selectedRequestId || !data) return
    const selected = items.find((request) => String(request.id) === selectedRequestId)
    if (selected) {
      setViewing(selected)
      setSelectedRequestId(null)
    }
  }, [data, items, selectedRequestId])
  const counts = data?.counts || { pending: 0, approved: 0, rejected: 0, cancelled: 0 }
  const countOf = (s) => (s === 'all' ? counts.pending + counts.approved + counts.rejected + counts.cancelled : counts[s])
  const total = data?.pagination?.total ?? 0
  const filtered = search || status !== 'all' || field || range.from || range.to
  const first = loading && !data
  const reset = () => { setQ(''); setStatus('all'); setField(''); setRange({ from: '', to: '' }); setPage(1) }
  const onFilter = (set) => (v) => { set(v); setPage(1) }
  const requestActions = (request) => ({
    subject: refOf(request),
    onView: () => setViewing(request),
    onApprove: request.status === 'pending' ? () => setApproving(request) : undefined,
    onReject: request.status === 'pending' ? () => setRejecting(request) : undefined,
  })

  return (
    <>
      <PageHeader className="mb-6" title="Change Requests" description="Review profile update requests submitted by Company Admins. New requests appear here live." />
      <SearchStatusFilters
        searchLabel="Search requests"
        q={q}
        onSearchChange={onFilter(setQ)}
        status={status}
        onStatusChange={onFilter(setStatus)}
        options={STATUSES.map((s) => ({ value: s, label: `${cap(s)} · ${countOf(s)}` }))}
        range={range}
        onDateChange={onFilter(setRange)}
        onClear={filtered ? reset : undefined}
      >
        <label className={filterLabel}>
          <span>Changed field</span>
          <select className={filterControl} value={field} onChange={(event) => onFilter(setField)(event.target.value)}>
            <option value="">All fields</option>
            {FIELDS.map((key) => <option key={key} value={key}>{fieldLabel(key)}</option>)}
          </select>
        </label>
      </SearchStatusFilters>

      {error && !data ? (
        <EmptyState icon={TriangleAlert} title="Could not load requests" body={error.message} action={<Button variant="secondary" onClick={reload}><RefreshCw className="size-4" aria-hidden />Try again</Button>} />
      ) : (
        <TableCard title="List of change requests" description="Profile update requests from Company Admins, newest first">
          <ResponsiveDataShell mobile={first ? (
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
          ) : items.map((request) => (
            <DataCard key={request.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <CompanyAvatar name={request.companyName} fallbackSrc={request.adminImage} />
                  <div className="min-w-0">
                    <Link to={`/accounts/${request.companyId}`} className="block text-sm font-semibold break-words hover:text-primary">{request.companyName}</Link>
                    <button type="button" onClick={() => setViewing(request)} className="mt-1 font-mono text-xs text-accent-foreground hover:underline">{refOf(request)}</button>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <StatusBadge status={cap(request.status)} />
                </div>
              </div>
              <p className="mt-2 text-xs break-words text-muted-foreground">{request.adminEmail}</p>
              <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(request.submittedAt)}</p>
              <div className="mt-2 flex flex-wrap gap-1"><RequestFieldBadges fields={request.fields} /></div>
              <div className="mt-2 flex justify-end border-t border-border pt-2"><RowActions {...requestActions(request)} /></div>
            </DataCard>
          ))} desktop={
            <Table className="min-w-[600px] text-sm" aria-busy={loading}>
              <thead><tr>
                <TableHead>Request</TableHead><TableHead>Company</TableHead><TableHead className="hidden xl:table-cell">Admin email</TableHead>
                <TableHead className="hidden md:table-cell">Submitted</TableHead><TableHead className="hidden sm:table-cell">Fields</TableHead><TableHead>Status</TableHead><TableHead sticky>Actions</TableHead>
              </tr></thead>
              {first ? <tbody><SkeletonRows rows={6} cols={5} /></tbody> : (
                <motion.tbody animate={{ opacity: loading ? 0.55 : 1 }} transition={{ duration: 0.15 }}>
                  {items.map((r) => {
                    return (
                      <TableRow key={r.id}>
                        <TableCell><button type="button" onClick={() => setViewing(r)} className="tnum rounded-md font-mono text-[13px] font-semibold whitespace-nowrap transition-colors hover:text-primary hover:underline">{refOf(r)}</button></TableCell>
                        <TableCell><Link to={`/accounts/${r.companyRef || r.companyId}`} className="flex items-center gap-3 rounded-lg hover:text-primary"><CompanyAvatar name={r.companyName} fallbackSrc={r.adminImage} /><span className="font-semibold">{r.companyName}</span></Link></TableCell>
                        <TableCell className="hidden max-w-[220px] truncate text-muted-foreground xl:table-cell" title={r.adminEmail}>{r.adminEmail}</TableCell>
                        <TableCell className="tnum hidden whitespace-nowrap text-muted-foreground md:table-cell">{formatDateTime(r.submittedAt)}</TableCell>
                        <TableCell className="hidden sm:table-cell"><div className="flex flex-wrap gap-1"><RequestFieldBadges fields={r.fields} /></div></TableCell>
                        <TableCell><StatusBadge status={cap(r.status)} /></TableCell>
                        <TableCell sticky><RowActions {...requestActions(r)} /></TableCell>
                      </TableRow>
                    )
                  })}
                </motion.tbody>
              )}
            </Table>
          } />
          {!first && !items.length && (filtered
            ? <EmptyState icon={SearchX} title="No requests match your filters" body="Try a different search, status or date range." action={<Button variant="secondary" onClick={reset}><FilterX className="size-4" aria-hidden />Clear filters</Button>} />
            : <EmptyState icon={ClipboardCheck} title="No change requests yet" body="Requests from Company Admins will show up here." />)}
          {data && <TablePagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={onFilter(setPerPage)} />}
        </TableCard>
      )}

      <ViewDialog req={viewing} onClose={() => setViewing(null)}
        onApprove={() => { setApproving(viewing); setViewing(null) }} onReject={() => { setRejecting(viewing); setViewing(null) }} />
      <ApproveDialog req={approving} onClose={() => setApproving(null)} onDone={reload} />
      <RejectDialog req={rejecting} onClose={() => setRejecting(null)} onDone={reload} />
    </>
  )
}