// Requirement notes: types, upload checks, and the API calls used by the Requirements tab and Add Company.
import { api } from '@/lib/api'

export const REQ_TYPES = [
  ['general', 'General Requirement'],
  ['ui_explanation', 'UI Explanation'],
  ['design', 'Design Requirement'],
  ['technical', 'Technical Requirement'],
]
export const REQ_TYPE_LABEL = Object.fromEntries(REQ_TYPES)

export const FILE_MAX_BYTES = 10 * 1024 * 1024
// Programs and scripts are refused. Every other file type is accepted.
const BLOCKED = new Set(['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'ps1', 'sh', 'jar', 'dll', 'vbs', 'apk', 'app', 'dmg', 'pkg'])

export const formatBytes = (n) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

// Returns the problem with a file, or null when it can be added.
export function checkUpload(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (file.name.includes('.') && BLOCKED.has(ext)) return 'Programs and scripts (.exe, .bat, .sh and similar) are not allowed.'
  if (file.size === 0) return 'The file is empty.'
  if (file.size > FILE_MAX_BYTES) return `The file is ${formatBytes(file.size)}. The limit is 10 MB.`
  return null
}

export const readBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
  reader.onerror = () => reject(new Error('The file could not be read. Please try again.'))
  reader.readAsDataURL(file)
})

// Plain text of notes (for the "has notes" check). Empty formatting is not text.
export const notesText = (html) => (new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '').replace(/\u00a0/g, ' ').trim()
export const notesHaveContent = (html) => notesText(html).length > 0 || /<img\b/i.test(html || '')

export const encodeFiles = async (files) => Promise.all(files.map(async (f) => ({ name: f.name, contentBase64: await readBase64(f) })))

// Date and time with the time zone, in the Super Admin's own zone.
export const formatDateTime = (iso) => new Date(iso).toLocaleString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
})

export const requirementsApi = {
  list: (companyId, filters = {}) => {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v))
    return api.get(`/super-admin/companies/${companyId}/requirements${qs.toString() ? `?${qs}` : ''}`)
  },
  create: (companyId, body) => api.post(`/super-admin/companies/${companyId}/requirements`, body),
  update: (companyId, id, body) => api.patch(`/super-admin/companies/${companyId}/requirements/${id}`, body),
  remove: (companyId, id) => api.del(`/super-admin/companies/${companyId}/requirements/${id}`),
  addFiles: (companyId, id, files) => api.post(`/super-admin/companies/${companyId}/requirements/${id}/files`, { files }),
  removeFile: (companyId, id, fileId) => api.del(`/super-admin/companies/${companyId}/requirements/${id}/files/${fileId}`),
}

// The server returns file URLs with the /api prefix that the API client adds itself.
export const apiPath = (url) => url.replace(/^\/api/, '')

export const skippedText = (list) => list.map((f) => `${f.name} (${f.reason})`).join('; ')
