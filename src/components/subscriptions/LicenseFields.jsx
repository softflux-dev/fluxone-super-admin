import { FieldShell } from '@/components/ui/fields'
import { Plus } from 'lucide-react'

// Shared pieces for the enterprise licence screens: PDF upload, and money in whole paisa so milestones add up exactly.

export const PDF_MAX_BYTES = 5 * 1024 * 1024

export const toPaisa = (x) => Math.round((Number(x) || 0) * 100)

// Returns an error message, or null when the file can be uploaded.
export function checkPdf(file, label) {
  if (!file) return `Upload the ${label} as a PDF.`
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) return `The ${label} must be a PDF file.`
  if (file.size > PDF_MAX_BYTES) return `The ${label} must be 5 MB or smaller.`
  return null
}

// Reads a PDF as base64, for the API. Resolves { name, data }.
export function readPdf(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, data: String(reader.result).split(',')[1] })
    reader.onerror = () => reject(new Error('Could not read the file. Try again.'))
    reader.readAsDataURL(file)
  })
}

// Time zones for the "Effective from" choice. Defaults to the system zone.
export function systemTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}
export function timeZones() {
  try { return Intl.supportedValuesOf('timeZone') } catch { return [systemTimeZone()] }
}

// Milliseconds a zone is ahead of UTC at the instant ts.
function zoneOffsetMs(ts, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ts)).map((x) => [x.type, x.value]))
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second))
  return asUtc - Math.floor(ts / 1000) * 1000
}

// Turns a wall-clock time in a zone ("2027-01-15T09:30" in Asia/Karachi) into an ISO instant.
export function zonedToIso(local, tz) {
  const [d, t] = local.split('T')
  const [y, mo, da] = d.split('-').map(Number)
  const [h, mi] = t.split(':').map(Number)
  const guess = Date.UTC(y, mo - 1, da, h, mi)
  const first = guess - zoneOffsetMs(guess, tz)
  return new Date(guess - zoneOffsetMs(first, tz)).toISOString()
}

// A file picker for one PDF. Visible label, file name, and the error text.
export function PdfField({ id, label, file, onChange, error, hint, required = false, currentName = null }) {
  return (
    <FieldShell id={id} label={`${label}${required ? ' (required)' : ''}`} error={error} hint={hint}>
      <div className="flex flex-wrap items-center gap-3">
        <input id={id} type="file" accept="application/pdf,.pdf" className="peer sr-only"
          onChange={(e) => onChange(e.target.files?.[0] || null)} />
        <label htmlFor={id} className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted px-3 text-sm font-semibold hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
          <Plus className="size-4" aria-hidden="true" />
          {file || currentName ? 'Change PDF' : 'Upload PDF'}
        </label>
        <span className="max-w-full break-all text-xs text-muted-foreground">
          {file ? file.name : currentName ? `Uploaded: ${currentName}` : 'No file chosen'}
        </span>
      </div>
    </FieldShell>
  )
}
