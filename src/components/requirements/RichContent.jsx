// Shows saved notes. The HTML is cleaned again here. Images stored as requirement files are loaded with the
// session token (a plain image tag cannot send it), so they are fetched and shown from a local address.
import { useEffect, useMemo, useRef } from 'react'
import DOMPurify from 'dompurify'
import { fetchBlobUrl } from '@/lib/api'
import { apiPath } from '@/lib/requirements'
import './rich.css'

const clean = (html) => DOMPurify.sanitize(html || '', {
  ALLOWED_TAGS: ['h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'img', 'blockquote', 'code', 'pre'],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt', 'width', 'height', 'colspan', 'rowspan'],
  ALLOW_DATA_ATTR: false,
})

export function RichContent({ html, className = '' }) {
  const ref = useRef(null)
  const safe = useMemo(() => clean(html), [html])

  useEffect(() => {
    const root = ref.current
    if (!root) return undefined
    const urls = []
    let alive = true
    root.querySelectorAll('a[href]').forEach((a) => { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer') })
    root.querySelectorAll('img[src*="/requirements/files/"]').forEach((img) => {
      const original = img.getAttribute('src')
      fetchBlobUrl(apiPath(original)).then((u) => {
        if (!alive) { URL.revokeObjectURL(u); return }
        urls.push(u)
        img.setAttribute('src', u)
      }).catch(() => img.setAttribute('alt', 'Image could not be loaded'))
    })
    return () => { alive = false; urls.forEach((u) => URL.revokeObjectURL(u)) }
  }, [safe])

  return <div ref={ref} className={`rich-content ${className}`} dangerouslySetInnerHTML={{ __html: safe }} />
}
