import { useState } from 'react'
import { Avatar } from '@/components/ui/misc'
import { publicAssetUrl } from '@/lib/api'
import { cn } from '@/lib/utils'

export function CompanyAvatar({ name, src, fallbackSrc, className }) {
  const [failedUrls, setFailedUrls] = useState([])
  const logoUrl = publicAssetUrl(src)
  const photoUrl = publicAssetUrl(fallbackSrc)
  const url = [logoUrl, photoUrl].find((candidate) => candidate && !failedUrls.includes(candidate))

  if (!url) return <Avatar name={name} size="sm" className={className} />

  return (
    <img src={url} alt="" loading="lazy" onError={() => setFailedUrls((previous) => [...previous, url])}
      className={cn('size-9 shrink-0 rounded-xl border border-border bg-slate-50', url === logoUrl ? 'object-contain' : 'object-cover', className)} />
  )
}
