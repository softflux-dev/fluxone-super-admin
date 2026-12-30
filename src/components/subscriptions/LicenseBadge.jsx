// The licence badge (Flow 8.1): a small card with the licence name, company, licence ID, issue date, and the product
// name and logo when they are set. Used on the Super Admin licence record and the Company Admin plan card.
export function LicenseBadge({ name, companyName, licenceId, issueDate, productName, logoUrl }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3.5">
      {logoUrl ? (
        <img src={logoUrl} alt={productName ? `${productName} logo` : 'Licence logo'} className="size-12 shrink-0 rounded-lg border border-border bg-white object-contain p-1" />
      ) : (
        <div aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-lg border border-border bg-white text-xs font-bold text-muted-foreground">
          {(productName || name || 'L').trim().charAt(0).toUpperCase()}
        </div>
      )}
      <dl className="grid min-w-0 flex-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Licence</dt><dd className="truncate font-semibold">{name}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Company</dt><dd className="truncate font-semibold">{companyName || '—'}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Licence ID</dt><dd className="font-mono text-xs font-semibold">{licenceId}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Issue date</dt><dd className="font-semibold">{issueDate || '—'}</dd></div>
        {productName ? <div className="min-w-0 sm:col-span-2"><dt className="text-xs text-muted-foreground">Product</dt><dd className="truncate font-semibold">{productName}</dd></div> : null}
      </dl>
    </div>
  )
}
