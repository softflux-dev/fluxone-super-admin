import { useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { TextField, SelectField } from '@/components/ui/fields'
import { billing } from '@/lib/billingStore'
import { formatMoney } from '@/lib/subscriptions'
import { checkPdf, readPdf, PdfField, toPaisa } from '@/components/subscriptions/LicenseFields'

const today = () => new Date().toISOString().slice(0, 10)

// Marks one milestone invoice paid (Flow 8.3). The first milestone needs the signed contract and the signed NDA.
export function MilestonePaidDialog({ milestone, license, onClose, onDone }) {
  const isFirst = milestone.seq === 1
  const hasSignedContract = Boolean(license.files?.signedContract)
  const hasSignedNda = Boolean(license.files?.signedNda)
  const [paidDate, setPaidDate] = useState(today())
  const [method, setMethod] = useState('')
  const [reference, setReference] = useState('')
  const [signedContract, setSignedContract] = useState(null)
  const [signedNda, setSignedNda] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const n = {}
    if (!paidDate) n.paidDate = 'Choose the paid date.'
    else if (paidDate > today()) n.paidDate = 'The paid date cannot be in the future.'
    if (!method) n.method = 'Choose how the client paid.'
    // The first milestone needs the signed copy: a new file, or one already uploaded.
    if (isFirst) {
      if (signedContract || !hasSignedContract) {
        const pdfError = checkPdf(signedContract, 'signed contract')
        if (pdfError) n.signedContract = pdfError
      }
      if (signedNda || !hasSignedNda) {
        const pdfError = checkPdf(signedNda, 'signed NDA')
        if (pdfError) n.signedNda = pdfError
      }
    }
    setErrors(n)
    if (Object.keys(n).length) return

    setSaving(true)
    const signedDocs = {}
    try {
      if (signedContract) signedDocs.signedContract = await readPdf(signedContract)
      if (signedNda) signedDocs.signedNda = await readPdf(signedNda)
    } catch (err) {
      setSaving(false)
      return setErrors({ signedContract: err.message })
    }
    const result = await billing.markPaid(milestone.invoiceDisplayId, { paidDate, method, reference: reference.trim(), ...signedDocs })
    setSaving(false)
    if (result.error) return setErrors({ submit: result.error })
    onDone(result.license)
  }

  return (
    <Dialog open onClose={onClose} size="sm" title="Mark milestone as paid"
      description={`${milestone.name} · ${formatMoney(milestone.amount)}. The client paid outside the system.`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="milestone-paid-form" disabled={saving}>{saving ? 'Saving…' : 'Mark as paid'}</Button>
      </>}>
      <form id="milestone-paid-form" onSubmit={submit} noValidate className="grid gap-4">
        <TextField label="Paid date" type="date" required value={paidDate} max={today()} onChange={(e) => setPaidDate(e.target.value)} error={errors.paidDate} />
        <SelectField label="Payment method" required value={method} onChange={(e) => setMethod(e.target.value)} error={errors.method}>
          <option value="">Choose a method</option>
          <option>Cash</option><option>Bank Transfer</option><option>Other</option>
        </SelectField>
        <TextField label="Reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} />
        {isFirst ? (
          <>
          <PdfField id="milestone-signed-contract" label="Signed contract (PDF)" required={!hasSignedContract} file={signedContract}
            currentName={hasSignedContract ? license.files.signedContract.fileName : null}
            onChange={(file) => { setSignedContract(file); setErrors((x) => ({ ...x, signedContract: undefined })) }}
            error={errors.signedContract} hint={hasSignedContract ? 'Already on file. Upload a new one only to replace it.' : 'Required for the first milestone.'} />
          <PdfField id="milestone-signed-nda" label="Signed NDA (PDF)" required={!hasSignedNda} file={signedNda}
            currentName={hasSignedNda ? license.files.signedNda.fileName : null}
            onChange={(file) => { setSignedNda(file); setErrors((x) => ({ ...x, signedNda: undefined })) }}
            error={errors.signedNda} hint={hasSignedNda ? 'Already on file. Upload a new one only to replace it.' : 'Required for the first milestone.'} />
          </>
        ) : null}
        {errors.submit ? <p className="text-sm text-red-600">{errors.submit}</p> : null}
      </form>
    </Dialog>
  )
}

// After a milestone is paid, asks for the date the next milestone is sent, and lets the unissued prices be
// rebalanced. The last milestone is the remainder of the fee and cannot be typed in (Flow 8.3).
export function NextMilestoneDialog({ license, milestone, onClose, onDone }) {
  const pending = license.milestones.filter((m) => m.status === 'scheduled')
  const last = pending[pending.length - 1]
  const [sendOn, setSendOn] = useState('')
  const [note, setNote] = useState(milestone.note || '')
  const [amounts, setAmounts] = useState(() => Object.fromEntries(pending.map((m) => [m.id, String(m.amount)])))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const fee = toPaisa(license.fee)
  const issued = license.milestones.filter((m) => m.status !== 'scheduled').reduce((sum, m) => sum + toPaisa(m.amount), 0)
  // The last milestone is the remainder: the fee less every other milestone.
  const editable = pending.slice(0, -1)
  const editedSum = editable.reduce((sum, m) => sum + toPaisa(amounts[m.id]), 0)
  const lastAmount = last ? fee - issued - editedSum : 0
  const allocated = issued + editedSum + (last ? lastAmount : 0)
  const remaining = fee - allocated
  const canSave = Boolean(sendOn) && remaining === 0 && lastAmount > 0 && editable.every((m) => Number(amounts[m.id]) > 0)

  const submit = async (e) => {
    e.preventDefault()
    const n = {}
    if (!sendOn) n.sendOn = 'Choose the date to send this milestone.'
    else if (sendOn < today()) n.sendOn = 'The date cannot be in the past.'
    else if (license.issueDate && sendOn > license.issueDate) n.sendOn = `The date cannot be after the licence issue date (${license.issueDate}).`
    if (lastAmount <= 0) n.amounts = 'The other milestones add up to more than the fee. Lower them.'
    setErrors(n)
    if (Object.keys(n).length) return

    setSaving(true)
    // Only changed prices are sent. The last milestone is worked out by the server from the fee.
    const changed = editable
      .filter((m) => toPaisa(amounts[m.id]) !== toPaisa(m.amount))
      .map((m) => ({ id: m.id, amount: Number(amounts[m.id]) }))
    const err = await billing.scheduleMilestone(milestone.id, { sendOn, amounts: changed, note: note.trim() })
    setSaving(false)
    if (err) return setErrors({ submit: err })
    onDone()
  }

  return (
    <Dialog open onClose={onClose} size="lg" title="Next milestone"
      description={`${milestone.name} is next. Choose the date it is sent to the Company Admin.`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Later</Button>
        <Button type="submit" form="next-milestone-form" disabled={saving || !canSave}>{saving ? 'Saving…' : 'Schedule milestone'}</Button>
      </>}>
      <form id="next-milestone-form" onSubmit={submit} noValidate className="space-y-5">
        <TextField label="Send date" type="date" required min={today()} max={license.issueDate || undefined} value={sendOn}
          onChange={(e) => { setSendOn(e.target.value); setErrors((x) => ({ ...x, sendOn: undefined })) }} error={errors.sendOn}
          hint={`If today, the invoice is issued now. Otherwise it is issued on this date. The licence issue date is ${license.issueDate}.`} />

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr><th className="px-3 py-2 font-medium">Milestone</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 text-right font-medium">Amount (PKR)</th></tr>
            </thead>
            <tbody>
              {license.milestones.map((m) => {
                const isEditable = editable.some((x) => x.id === m.id)
                const isLast = last?.id === m.id
                return (
                  <tr key={m.id} className="border-t border-border">
                    <td className="px-3 py-2">{m.name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{m.status === 'scheduled' ? 'Not issued' : m.status}</td>
                    <td className="px-3 py-2 text-right">
                      {isEditable ? (
                        <input aria-label={`Amount for ${m.name}`} type="number" min="0.01" step="0.01" value={amounts[m.id]}
                          onChange={(e) => { setAmounts((x) => ({ ...x, [m.id]: e.target.value })); setErrors((x) => ({ ...x, amounts: undefined })) }}
                          className="h-9 w-36 rounded-lg border border-border bg-background px-2 text-right tnum" />
                      ) : isLast ? (
                        <span className="tnum font-semibold" title="The remainder of the fee">{formatMoney(lastAmount / 100)}</span>
                      ) : (
                        <span className="tnum">{formatMoney(m.amount)}</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <TextField label={`Note for ${milestone.name} (optional)`} value={note} onChange={(e) => setNote(e.target.value)}
          hint="Kept on the milestone for the Super Admin and shown on its invoice." />
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div><dt className="text-xs text-muted-foreground">Licence fee</dt><dd className="tnum font-semibold">{formatMoney(license.fee)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Allocated</dt><dd className="tnum font-semibold">{formatMoney(allocated / 100)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Remaining</dt><dd className={`tnum font-semibold ${remaining === 0 ? '' : 'text-red-600'}`}>{formatMoney(remaining / 100)}</dd></div>
        </dl>
        <p className="text-xs text-muted-foreground">The last milestone is the remainder of the fee and is worked out automatically. Issued milestones cannot be changed.</p>
        {errors.amounts ? <p className="text-sm text-red-600">{errors.amounts}</p> : null}
        {errors.submit ? <p className="text-sm text-red-600">{errors.submit}</p> : null}
      </form>
    </Dialog>
  )
}
