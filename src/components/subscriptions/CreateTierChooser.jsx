import { Dialog } from '@/components/ui/Dialog'

// The one place a custom tier for a company is chosen: Custom Limits, or an Enterprise White-Label License (Flow 8).
// Used by the Subscription tab and by the plus button on Add Company, so both offer the same choices.
export function CreateTierChooser({ open, onClose, companyName, onCustom, onEnterprise }) {
  return (
    <Dialog open={open} onClose={onClose} title="Create custom tier" description={companyName ? `Choose the kind of tier for ${companyName}.` : 'Choose the kind of tier for this company.'}>
      <div className="grid gap-3">
        <button type="button" onClick={onCustom} className="rounded-xl border border-border p-4 text-left transition-colors hover:bg-muted">
          <span className="block text-sm font-semibold">Custom Limits</span>
          <span className="mt-1 block text-[13px] text-muted-foreground">Starts from the current plan with its own limits and price. Only this company can use it.</span>
        </button>
        <button type="button" onClick={onEnterprise} className="rounded-xl border border-border p-4 text-left transition-colors hover:bg-muted">
          <span className="block text-sm font-semibold">Enterprise White-Label License</span>
          <span className="mt-1 block text-[13px] text-muted-foreground">A one-time license with milestone payments, its own product name and domain, and contract documents.</span>
        </button>
      </div>
    </Dialog>
  )
}
