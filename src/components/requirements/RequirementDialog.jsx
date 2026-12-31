// Add or edit a requirement entry. A new entry needs notes or at least one file. Editing keeps the creation
// time and author; the entry is marked edited. Files added here are stored with their own upload time.
import { useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { RequirementFields, emptyRequirement } from '@/components/requirements/RequirementFields'
import { encodeFiles, notesHaveContent, requirementsApi } from '@/lib/requirements'

export function RequirementDialog({ open, onClose, companyId, entry, onSaved }) {
  const editing = Boolean(entry)
  const [value, setValue] = useState(() => (entry
    ? { type: entry.type, title: entry.title || '', notes: entry.notes || '', files: [] }
    : emptyRequirement()))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setError('')
    const hasNotes = notesHaveContent(value.notes)
    const existingFiles = entry?.files?.length || 0
    if (!hasNotes && value.files.length === 0 && existingFiles === 0) {
      setError('Add notes or at least one file.')
      return
    }
    setSaving(true)
    try {
      let skipped = []
      if (!editing) {
        const res = await requirementsApi.create(companyId, {
          type: value.type,
          title: value.title,
          notes: hasNotes ? value.notes : '',
          files: await encodeFiles(value.files),
        })
        skipped = res.skippedFiles || []
      } else {
        await requirementsApi.update(companyId, entry.id, { type: value.type, title: value.title, notes: value.notes })
        if (value.files.length) {
          const res = await requirementsApi.addFiles(companyId, entry.id, await encodeFiles(value.files))
          skipped = res.skippedFiles || []
        }
      }
      onSaved?.(skipped)
      onClose()
    } catch (err) {
      setError(err.message || 'The requirement could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} size="lg" title={editing ? 'Edit requirement' : 'Add requirement'}
      description="Only Super Admins can see requirements. The date, time and your name are recorded automatically."
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button onClick={save} loading={saving}>{editing ? 'Save changes' : 'Add requirement'}</Button>
      </>}>
      <div className="space-y-4">
        {error ? <p role="alert" className="text-sm font-semibold text-foreground">{error}</p> : null}
        <RequirementFields value={value} onChange={setValue} />
        {editing && entry.files?.length ? (
          <p className="text-xs text-muted-foreground">Existing files stay on the entry. Remove one from the entry card.</p>
        ) : null}
      </div>
    </Dialog>
  )
}

