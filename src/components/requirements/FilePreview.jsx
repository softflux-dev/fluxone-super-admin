// Shows a requirement file in the page: PDFs, images, video and audio. Other files are downloaded.
import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { download, fetchBlobUrl } from '@/lib/api'
import { apiPath, formatBytes } from '@/lib/requirements'

export function FilePreview({ file, onClose }) {
  const [url, setUrl] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let made = null
    let alive = true
    fetchBlobUrl(apiPath(file.url)).then((u) => {
      made = u
      if (alive) setUrl(u); else URL.revokeObjectURL(u)
    }).catch((err) => alive && setError(err.message))
    return () => { alive = false; if (made) URL.revokeObjectURL(made) }
  }, [file.url])

  const saveAs = () => download(`${apiPath(file.url)}?download=1`, file.name).catch((err) => setError(err.message))
  const kind = file.mime.split('/')[0]

  return (
    <Dialog open onClose={onClose} size="lg" title={file.name} description={`${formatBytes(file.size)} · ${file.mime}`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Close</Button>
        <Button onClick={saveAs}><Download className="size-4" aria-hidden />Download</Button>
      </>}>
      {error ? <p role="alert" className="text-sm font-semibold text-foreground">{error}</p> : null}
      {!url && !error ? <p className="text-sm text-muted-foreground">Loading the file…</p> : null}
      {url && file.mime === 'application/pdf' ? <iframe title={file.name} src={url} className="h-[70vh] w-full rounded-lg border border-border" /> : null}
      {url && kind === 'image' ? <img src={url} alt={file.name} className="mx-auto max-h-[70vh] rounded-lg" /> : null}
      {url && kind === 'video' ? <video controls src={url} className="max-h-[70vh] w-full rounded-lg bg-black" aria-label={file.name} /> : null}
      {url && kind === 'audio' ? <audio controls src={url} className="w-full" aria-label={file.name} /> : null}
      {url && !['image', 'video', 'audio'].includes(kind) && file.mime !== 'application/pdf' ? <p className="text-sm text-muted-foreground">This file type cannot be shown here. Download it to open it.</p> : null}
    </Dialog>
  )
}
