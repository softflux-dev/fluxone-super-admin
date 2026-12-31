// Notes editor: headings, bold, italic, bullet and numbered lists, links, tables and pasted images.
// A pasted image is kept in the notes until saving; the server then stores it as a separate file of the entry.
import { useEffect, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { TableHeader } from '@tiptap/extension-table-header'
import { TableCell } from '@tiptap/extension-table-cell'
import { Bold, Heading2, ImagePlus, Italic, Link as LinkIcon, List, ListOrdered, Redo2, Table as TableIcon, Undo2 } from 'lucide-react'
import { FILE_MAX_BYTES, formatBytes } from '@/lib/requirements'
import './rich.css'

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

function ToolButton({ label, active, onClick, children }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={active || undefined} onClick={onClick}
      className={`inline-flex size-8 items-center justify-center rounded-md text-zinc-700 transition-colors hover:bg-muted ${active ? 'bg-muted text-primary' : ''}`}>
      {children}
    </button>
  )
}

export function RichEditor({ value, onChange, label = 'Notes', placeholder = 'Write the notes here.', onError }) {
  const insertRef = useRef(null)
  const fileRef = useRef(null)
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' } } }),
      Image.configure({ allowBase64: true }),
      Table.configure({ resizable: false }),
      TableRow, TableHeader, TableCell,
    ],
    content: value || '',
    editorProps: {
      attributes: { 'aria-label': label, 'aria-multiline': 'true', role: 'textbox', 'data-placeholder': placeholder, class: 'rte-body' },
      handlePaste: (_view, event) => {
        const images = [...(event.clipboardData?.files || [])].filter((f) => IMAGE_TYPES.includes(f.type))
        if (!images.length) return false
        event.preventDefault()
        insertRef.current?.(images)
        return true
      },
      handleDrop: (_view, event) => {
        const images = [...(event.dataTransfer?.files || [])].filter((f) => IMAGE_TYPES.includes(f.type))
        if (!images.length) return false
        event.preventDefault()
        insertRef.current?.(images)
        return true
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  })

  useEffect(() => {
    if (!editor) return
    insertRef.current = async (files) => {
      for (const f of files) {
        if (f.size > FILE_MAX_BYTES) { onError?.(`${f.name} is ${formatBytes(f.size)}. The limit is 10 MB.`); continue }
        const src = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.onerror = () => reject(new Error('The image could not be read.'))
          reader.readAsDataURL(f)
        }).catch((err) => { onError?.(err.message); return null })
        if (src) editor.chain().focus().setImage({ src, alt: f.name }).run()
      }
    }
    return () => { insertRef.current = null }
  }, [editor, onError])

  if (!editor) return null
  const addLink = () => {
    const href = window.prompt('Link address (starts with https://)', 'https://')
    if (!href) return
    if (!/^(https?:\/\/|mailto:)/i.test(href.trim())) { onError?.('Use a link that starts with https:// or mailto:.'); return }
    editor.chain().focus().extendMarkRange('link').setLink({ href: href.trim() }).run()
  }

  return (
    <div className="rte rounded-xl border border-border bg-white shadow-input">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-border p-1.5">
        <ToolButton label="Heading" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="size-4" aria-hidden /></ToolButton>
        <ToolButton label="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="size-4" aria-hidden /></ToolButton>
        <ToolButton label="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="size-4" aria-hidden /></ToolButton>
        <ToolButton label="Bullet list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="size-4" aria-hidden /></ToolButton>
        <ToolButton label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="size-4" aria-hidden /></ToolButton>
        <ToolButton label="Link" active={editor.isActive('link')} onClick={addLink}><LinkIcon className="size-4" aria-hidden /></ToolButton>
        <ToolButton label="Table (3 by 3)" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon className="size-4" aria-hidden /></ToolButton>
        <ToolButton label="Insert image" onClick={() => fileRef.current?.click()}><ImagePlus className="size-4" aria-hidden /></ToolButton>
        <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(',')} multiple className="hidden" aria-label="Choose images"
          onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; insertRef.current?.(files) }} />
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <ToolButton label="Undo" onClick={() => editor.chain().focus().undo().run()}><Undo2 className="size-4" aria-hidden /></ToolButton>
        <ToolButton label="Redo" onClick={() => editor.chain().focus().redo().run()}><Redo2 className="size-4" aria-hidden /></ToolButton>
      </div>
      <EditorContent editor={editor} className="px-3 py-2" />
    </div>
  )
}
