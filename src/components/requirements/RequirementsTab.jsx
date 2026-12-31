// Requirements tab on the company page. Super Admin only. Entries newest first, with filters and search.
import { useCallback, useEffect, useRef, useState } from 'react'
import { FileText, Paperclip, Pencil, Plus, Trash2, Download, Eye } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { SelectField, TextField } from '@/components/ui/fields'
import { EmptyState, SkeletonRows } from '@/components/ui/misc'
import { useDebounced, download } from '@/lib/api'
import { useStore } from '@/store'
import { REQ_TYPES, apiPath, checkUpload, encodeFiles, formatBytes, formatDateTime, requirementsApi, skippedText } from '@/lib/requirements'
import { RichContent } from '@/components/requirements/RichContent'
import { RequirementDialog } from '@/components/requirements/RequirementDialog'
import { FilePreview } from '@/components/requirements/FilePreview'

const EMPTY_FILTERS = { type: '', from: '', to: '', q: '' }

export function RequirementsTab({ companyId }) {
  const { toast } = useStore()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const q = useDebounced(filters.q, 300)
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState(null) // { entry } or {} for a new entry
  const [confirm, setConfirm] = useState(null) // { kind: 'entry' | 'file', entry, file? }
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      setItems(await requirementsApi.list(companyId, { type: filters.type, from: filters.from, to: filters.to, q }))
    } catch (err) {
      setError(err.message)
    }
  }, [companyId, filters.type, filters.from, filters.to, q])

  useEffect(() => { load() }, [load])

  const reportSkipped = (list) => { if (list?.length) toast('error', `Some files were not saved: ${skippedText(list)}`) }
  const filtered = Boolean(filters.type || filters.from || filters.to || filters.q)

  const runConfirmed = async () => {
    setBusy(true)
    try {
      if (confirm.kind === 'entry') {
        await requirementsApi.remove(companyId, confirm.entry.id)
        toast('success', 'Requirement deleted.')
      } else {
        await requirementsApi.removeFile(companyId, confirm.entry.id, confirm.file.id)
        toast('success', 'File removed.')
      }
      setConfirm(null)
      load()
    } catch (err) {
      toast('error', err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Requirements" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Requirements</h2>
          <p className="text-sm text-muted-foreground">Notes and files about what this company needs. Only Super Admins can see them. The Company Admin never does.</p>
        </div>
        <Button onClick={() => setEditor({})}><Plus className="size-4" aria-hidden />Add Requirement</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1.4fr]">
        <SelectField label="Type" value={filters.type} onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}>
          <option value="">All types</option>
          {REQ_TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </SelectField>
        <TextField label="From" type="date" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} />
        <TextField label="To" type="date" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} />
        <TextField label="Search" placeholder="Notes, titles and file names" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
      </div>

      {error ? <p role="alert" className="text-sm font-semibold text-foreground">{error}</p> : null}

      {items === null && !error ? <table className="w-full"><tbody><SkeletonRows rows={3} cols={2} /></tbody></table> : null}

      {items && items.length === 0 ? (
        <div className="surface">
          <EmptyState icon={FileText} title={filtered ? 'No requirements match these filters' : 'No requirements added yet'}
            body={filtered ? 'Change the filters or the search to see more.' : 'Add the first requirement for this company.'}
            action={!filtered ? <Button onClick={() => setEditor({})}><Plus className="size-4" aria-hidden />Add Requirement</Button> : null} />
        </div>
      ) : null}

      {items?.map((entry) => (
        <EntryCard key={entry.id} companyId={companyId} entry={entry}
          onEdit={() => setEditor({ entry })}
          onDelete={() => setConfirm({ kind: 'entry', entry })}
          onDeleteFile={(file) => setConfirm({ kind: 'file', entry, file })}
          onPreview={(file) => setPreview(file)}
          onFilesAdded={(skipped) => { reportSkipped(skipped); load() }}
          onError={(msg) => toast('error', msg)} />
      ))}

      {editor ? (
        <RequirementDialog open companyId={companyId} entry={editor.entry || null}
          onClose={() => setEditor(null)}
          onSaved={(skipped) => { reportSkipped(skipped); toast('success', editor.entry ? 'Requirement saved.' : 'Requirement added.'); load() }} />
      ) : null}

      {preview ? <FilePreview file={preview} onClose={() => setPreview(null)} /> : null}

      <Dialog open={Boolean(confirm)} onClose={() => !busy && setConfirm(null)} size="sm"
        title={confirm?.kind === 'entry' ? 'Delete this requirement?' : 'Remove this file?'}
        description={confirm?.kind === 'entry'
          ? `This removes the entry${confirm.entry.files.length ? ` and its ${confirm.entry.files.length} file(s)` : ''}. The deletion is kept in the company history.`
          : `${confirm?.file?.name || ''} will be removed. The removal is kept in the company history.`}
        footer={<>
          <Button variant="secondary" onClick={() => setConfirm(null)} disabled={busy}>Cancel</Button>
          <Button variant="danger" onClick={runConfirmed} loading={busy}>{confirm?.kind === 'entry' ? 'Delete requirement' : 'Remove file'}</Button>
        </>} />
    </section>
  )
}

function EntryCard({ companyId, entry, onEdit, onDelete, onDeleteFile, onPreview, onFilesAdded, onError }) {
  const fileInput = useRef(null)
  const [adding, setAdding] = useState(false)
  const addFiles = async (list) => {
    const ok = []
    for (const f of list) {
      const why = checkUpload(f)
      if (why) onError(`${f.name}: ${why}`)
      else ok.push(f)
    }
    if (!ok.length) return
    setAdding(true)
    try {
      const res = await requirementsApi.addFiles(companyId, entry.id, await encodeFiles(ok))
      onFilesAdded(res.skippedFiles || [])
    } catch (err) {
      onError(err.message)
    } finally {
      setAdding(false)
    }
  }
  const open = (file) => (file.inline ? onPreview(file) : download(`${apiPath(file.url)}?download=1`, file.name).catch((err) => onError(err.message)))

  return (
    <article className="surface space-y-4 p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">{entry.typeLabel}</p>
          <h3 className="mt-0.5 text-[15px] font-semibold">{entry.title || 'Untitled'}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Added {formatDateTime(entry.createdAt)} by {entry.createdBy}
            {entry.editedAt ? ` · Edited ${formatDateTime(entry.editedAt)} by ${entry.editedBy}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" size="sm" onClick={onEdit}><Pencil className="size-4" aria-hidden />Edit</Button>
          <Button variant="secondary" size="sm" onClick={onDelete} aria-label={`Delete requirement ${entry.title || ''}`.trim()}><Trash2 className="size-4" aria-hidden /></Button>
        </div>
      </header>

      {entry.notes && entry.notes.replace(/<[^>]+>/g, '').trim() ? <RichContent html={entry.notes} /> : null}

      {entry.files.length ? (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {entry.files.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{file.name}</p>
                <p className="text-xs text-muted-foreground">{formatBytes(file.size)} · Uploaded {formatDateTime(file.uploadedAt)} by {file.uploadedBy}</p>
              </div>
              <div className="flex gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => open(file)} aria-label={`${file.inline ? 'Preview' : 'Download'} ${file.name}`}>
                  {file.inline ? <Eye className="size-4" aria-hidden /> : <Download className="size-4" aria-hidden />}
                  {file.inline ? 'Preview' : 'Download'}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => onDeleteFile(file)} aria-label={`Remove ${file.name}`}><Trash2 className="size-4" aria-hidden /></Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <div>
        <input ref={fileInput} type="file" multiple className="sr-only" aria-label={`Add files to ${entry.title || 'this requirement'}`}
          onChange={(e) => { const list = [...e.target.files]; e.target.value = ''; addFiles(list) }} />
        <Button variant="secondary" size="sm" loading={adding} onClick={() => fileInput.current?.click()}>
          <Paperclip className="size-4" aria-hidden />Add files
        </Button>
      </div>
    </article>
  )
}
