import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Check, ClipboardCheck, FilterX, RefreshCw, SearchX, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { useStore, fieldLabel } from '@/store'
import { api, useDebounced, useFetch } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { DataCard, FilterBar, RowActions, TableCard, stickyTd, stickyTh, td, th } from '@/components/ui/table'
import { SearchInput } from '@/components/ui/SearchInput'
import { TextAreaField } from '@/components/ui/fields'
import { Avatar, DateRange, EmptyState, PageHeader, Pagination, Segmented, SkeletonRows, StatusBadge } from '@/components/ui/misc'
import { ErrorNote } from '@/components/CompanyDialogs'
import { fmtDateTime } from '@/lib/utils'

const PER_PAGE = 8
const STATUSES = ['all', 'pending', 'approved', 'rejected', 'cancelled']
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const refOf = ({ id, ref }) => [id, ref].find((value) => /^[A-Z]{3}-[A-Z]{3}-\d{5}$/.test(value)) || '—'

function ViewDialog({ req, onClose, onApprove, onReject }) {
  if (!req) return <Dialog open={false} onClose={onClose} title="" />
  const pending = req.status === 'pending'
  return (
    <Dialog open onClose={onClose} size="md" title={`Request ${refOf(req)}`} description={`Submitted ${fmtDateTime(req.submittedAt)}`}
      footer={pending ? <>
        <Button variant="danger" onClick={onReject}><X className="size-4" aria-hidden />Reject</Button>
        <Button variant="success" onClick={onApprove}><Check className="size-4" aria-hidden />Approve</Button>
      </> : <Button variant="secondary" onClick={onClose}>Close</Button>}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-muted p-3.5">
          <Avatar name={req.companyName} size="sm" />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{req.companyName}</p><p className="truncate text-xs text-muted-foreground">{req.adminName} · {req.adminEmail}</p></div>
          <StatusBadge status={cap(req.status)} />
        </div>
        <ul className="space-y-3">
          {Object.entries(req.fields).map(([k, f]) => (
            <li key={k} className="rounded-xl border border-border p-4">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{fieldLabel(k)}</p>
              <div className="mt-2 flex flex-col gap-1.5 text-sm sm:flex-row sm:items-center sm:gap-3">
                {k === 'image' ? (
                  <>
                    {f.from ? <img src={f.from} alt="Current photo" className="size-16 rounded-full object-cover outline -outline-offset-1 outline-black/10" /> : <span className="rounded-lg bg-muted px-2.5 py-1 text-muted-foreground">No photo</span>}
                    <ArrowRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
                    <img src={f.to} alt="Requested photo" className="size-16 rounded-full object-cover outline -outline-offset-1 outline-black/10" />
                  </>
                ) : (
                  <>
                    <span className="rounded-lg bg-muted px-2.5 py-1 break-all text-muted-foreground line-through">{f.from || '—'}</span>
                    <ArrowRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
                    <span className="rounded-lg border border-primary/30 bg-accent text-accent-foreground px-2.5 py-1 font-semibold break-all">{f.to}</span>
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
          ))}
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

export default function Requests() {
  const { requestsTick } = useStore()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(STATUSES.includes(params.get('status')) ? params.get('status') : 'all')
  const [range, setRange] = useState({ from: '', to: '' })
  const [page, setPage] = useState(1)
  const [viewing, setViewing] = useState(null)
  const [approving, setApproving] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const search = useDebounced(q.trim())
  useEffect(() => { document.title = 'Change Requests · Flux One Super Admin' }, [])
  useEffect(() => { if (params.has('status')) setParams({}, { replace: true }) }, []) // eslint-disable-line

  const path = useMemo(() => {
    const p = new URLSearchParams({ page, limit: PER_PAGE })
    if (search) p.set('q', search)
    if (status !== 'all') p.set('status', status)
    if (range.from) p.set('from', range.from)
    if (range.to) p.set('to', range.to)
    return `/super-admin/requests?${p}`
  }, [search, status, range, page])
  const { data, error, loading, reload } = useFetch(path)
  // A live push (new, cancelled or decided request) refreshes the open list.
  useEffect(() => { if (requestsTick) reload() }, [requestsTick]) // eslint-disable-line

  const items = data?.items || []
  const counts = data?.counts || { pending: 0, approved: 0, rejected: 0, cancelled: 0 }
  const countOf = (s) => (s === 'all' ? counts.pending + counts.approved + counts.rejected + counts.cancelled : counts[s])
  const total = data?.pagination.total ?? 0
  const filtered = search || status !== 'all' || range.from || range.to
  const first = loading && !data
  const reset = () => { setQ(''); setStatus('all'); setRange({ from: '', to: '' }); setPage(1) }
  const onFilter = (set) => (v) => { set(v); setPage(1) }

  return (
    <>
      <PageHeader title="Change Requests" description="Review profile update requests submitted by Company Admins. New requests appear here live." />
      <FilterBar>
        <SearchInput label="Search requests" value={q} onChange={onFilter(setQ)} placeholder="Search requests" />
        <div className="max-w-full overflow-x-auto overscroll-x-contain">
          <Segmented id="req-status" label="Filter by status" value={status} onChange={onFilter(setStatus)} options={STATUSES.map((s) => ({ value: s, label: `${cap(s)} · ${countOf(s)}` }))} />
        </div>
        <div className="lg:ml-auto"><DateRange {...range} onChange={onFilter(setRange)} /></div>
        {filtered && <Button variant="ghost" size="sm" onClick={reset}><FilterX className="size-4" aria-hidden />Clear</Button>}
      </FilterBar>

      {error && !data ? (
        <EmptyState icon={TriangleAlert} title="Could not load requests" body={error.message} action={<Button variant="secondary" onClick={reload}><RefreshCw className="size-4" aria-hidden />Try again</Button>} />
      ) : (
        <TableCard title="List of change requests" description="Profile update requests from Company Admins, newest first">
          <div className="relative overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[600px] text-sm" aria-busy={loading}>
              <thead><tr>
                <th className={th}>Request</th><th className={th}>Company</th><th className={`${th} hidden xl:table-cell`}>Admin email</th>
                <th className={`${th} hidden md:table-cell`}>Submitted</th><th className={`${th} hidden sm:table-cell`}>Fields</th><th className={th}>Status</th><th className={stickyTh}>Actions</th>
              </tr></thead>
              {first ? <tbody><SkeletonRows rows={6} cols={5} /></tbody> : (
                <motion.tbody animate={{ opacity: loading ? 0.55 : 1 }} transition={{ duration: 0.15 }}>
                  {items.map((r) => {
                    const pending = r.status === 'pending'
                    return (
                      <tr key={r.id} className="group border-t border-border/70 transition-colors duration-150 hover:bg-muted">
                        <td className={td}><button type="button" onClick={() => setViewing(r)} className="tnum rounded-md font-mono text-[13px] font-semibold whitespace-nowrap transition-colors hover:text-primary hover:underline">{refOf(r)}</button></td>
                        <td className={td}><Link to={`/accounts/${r.companyRef || r.companyId}`} className="flex items-center gap-3 rounded-lg hover:text-primary"><Avatar name={r.companyName} size="sm" /><span className="font-semibold">{r.companyName}</span></Link></td>
                        <td className={`${td} hidden max-w-[220px] truncate text-muted-foreground xl:table-cell`} title={r.adminEmail}>{r.adminEmail}</td>
                        <td className={`${td} tnum hidden whitespace-nowrap text-muted-foreground md:table-cell`}>{fmtDateTime(r.submittedAt)}</td>
                        <td className={`${td} hidden sm:table-cell`}><div className="flex flex-wrap gap-1">{Object.keys(r.fields).map((k) => <span key={k} className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">{fieldLabel(k)}</span>)}</div></td>
                        <td className={td}><StatusBadge status={cap(r.status)} /></td>
                        <td className={stickyTd}><RowActions subject={refOf(r)} onView={() => setViewing(r)} onApprove={pending ? () => setApproving(r) : undefined} onReject={pending ? () => setRejecting(r) : undefined} /></td>
                      </tr>
                    )
                  })}
                </motion.tbody>
              )}
            </table>
          </div>
          {!first && !items.length && (filtered
            ? <EmptyState icon={SearchX} title="No requests match your filters" body="Try a different search, status or date range." action={<Button variant="secondary" onClick={reset}><FilterX className="size-4" aria-hidden />Clear filters</Button>} />
            : <EmptyState icon={ClipboardCheck} title="No change requests yet" body="Requests from Company Admins will show up here." />)}
          {!first && <Pagination page={page} perPage={PER_PAGE} total={total} onPage={setPage} />}
        </TableCard>
      )}

      <ViewDialog req={viewing} onClose={() => setViewing(null)}
        onApprove={() => { setApproving(viewing); setViewing(null) }} onReject={() => { setRejecting(viewing); setViewing(null) }} />
      <ApproveDialog req={approving} onClose={() => setApproving(null)} onDone={reload} />
      <RejectDialog req={rejecting} onClose={() => setRejecting(null)} onDone={reload} />
    </>
  )
}
