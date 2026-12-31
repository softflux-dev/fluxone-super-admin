// The fields of a requirement entry: type, title, notes and attachments. Used by Add Company and by the
// Requirements tab. Files are checked as they are chosen; a file that is refused is named with the reason.
import { useState } from 'react'
import { Paperclip, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SelectField, TextField, FieldShell } from '@/components/ui/fields'
import { RichEditor } from '@/components/requirements/RichEditor'
import { REQ_TYPES, checkUpload, formatBytes } from '@/lib/requirements'

export const emptyRequirement = () => ({ type: 'general', title: '', notes: '', files: [] })

export function RequirementFields({ value, onChange, error }) {
  const [fileProblems, setFileProblems] = useState([])
  const [editorProblem, setEditorProblem] = useState('')
  const set = (patch) => onChange({ ...value, ...patch })

  const addFiles = (list) => {
    const problems = []
    const ok = []
    for (const f of list) {
      const why = checkUpload(f)
      if (why) problems.push(`${f.name}: ${why}`)
      else ok.push(f)
    }
    setFileProblems(problems)
    if (ok.length) set({ files: [...value.files, ...ok] })
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Type" required value={value.type} onChange={(e) => set({ type: e.target.value })}>
          {REQ_TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </SelectField>
        <TextField label="Title (optional)" value={value.title} maxLength={200} placeholder="For example: Checkout screens"
          onChange={(e) => set({ title: e.target.value })} />
      </div>

      <FieldShell id="requirement-notes" label="Notes" error={error || editorProblem || undefined}
        hint="Headings, bold, italic, lists, links and tables. Paste or drop an image to add it. Images are stored as separate files.">
        <RichEditor label="Notes" value={value.notes} onChange={(html) => { set({ notes: html }); setEditorProblem('') }}
          placeholder="Write the requirement here." onError={setEditorProblem} />
      </FieldShell>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-zinc-700">Attachments</span>
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-[13px] font-semibold hover:bg-muted">
            <Paperclip className="size-4" aria-hidden />Add files
            <input type="file" multiple className="sr-only" onChange={(e) => { addFiles([...e.target.files]); e.target.value = '' }} />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">Any file type except programs and scripts. Up to 10 MB each. Videos, PDFs, images, documents.</p>
        {fileProblems.length ? (
          <ul role="alert" className="space-y-1 text-xs font-semibold text-foreground">
            {fileProblems.map((p) => <li key={p}>{p}</li>)}
          </ul>
        ) : null}
        {value.files.length ? (
          <ul className="divide-y divide-border rounded-lg border border-border bg-white">
            {value.files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 truncate"><span className="font-medium">{f.name}</span> <span className="text-muted-foreground">{formatBytes(f.size)}</span></span>
                <Button variant="ghost" size="sm" aria-label={`Remove ${f.name}`} onClick={() => set({ files: value.files.filter((_, j) => j !== i) })}>
                  <X className="size-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
