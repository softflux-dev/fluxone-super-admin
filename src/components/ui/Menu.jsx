import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Ellipsis } from 'lucide-react'
import { cn } from '@/lib/utils'

// Row action menu. Portalled so table overflow never clips it.
export function Menu({ label, items, className }) {
  const [pos, setPos] = useState(null)
  const trigger = useRef(null)
  const list = useRef(null)
  const open = pos !== null

  const close = (restore = true) => { setPos(null); if (restore) trigger.current?.focus() }
  const toggle = () => {
    if (open) return close()
    const r = trigger.current.getBoundingClientRect()
    const flip = window.innerHeight - r.bottom < 220
    setPos({ right: window.innerWidth - r.right, top: flip ? undefined : r.bottom + 6, bottom: flip ? window.innerHeight - r.top + 6 : undefined, flip })
  }

  useEffect(() => {
    if (!open) return
    list.current?.querySelector('[role=menuitem]:not([disabled])')?.focus()
    const away = (e) => { if (!list.current?.contains(e.target) && !trigger.current?.contains(e.target)) close(false) }
    const hide = () => close(false)
    document.addEventListener('pointerdown', away)
    window.addEventListener('resize', hide)
    window.addEventListener('scroll', hide, true)
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('resize', hide); window.removeEventListener('scroll', hide, true) }
  }, [open])

  const onKey = (e) => {
    const els = [...list.current.querySelectorAll('[role=menuitem]:not([disabled])')]
    const i = els.indexOf(document.activeElement)
    const go = { ArrowDown: els[(i + 1) % els.length], ArrowUp: els[(i - 1 + els.length) % els.length], Home: els[0], End: els[els.length - 1] }[e.key]
    if (go) { e.preventDefault(); go.focus() }
    if (e.key === 'Escape') { e.preventDefault(); close() }
    if (e.key === 'Tab') close(false)
  }

  return (
    <>
      <button
        ref={trigger} type="button" onClick={toggle} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        className={cn('grid size-10 place-items-center rounded-xl text-muted-foreground transition-[background-color,color,scale] duration-150 hover:bg-muted hover:text-foreground enabled:active:scale-[0.96] aria-expanded:bg-muted aria-expanded:text-foreground', className)}
      >
        <Ellipsis className="size-5" aria-hidden />
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={list} role="menu" aria-label={label} onKeyDown={onKey}
              style={{ position: 'fixed', right: pos.right, top: pos.top, bottom: pos.bottom, transformOrigin: pos.flip ? 'bottom right' : 'top right' }}
              initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1, transition: { duration: 0.12, ease: 'easeOut' } }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
              className="z-[60] min-w-48 overflow-hidden overscroll-contain rounded-2xl bg-white p-1.5 shadow-pop"
            >
              {items.map((it) => (
                <button
                  key={it.label} role="menuitem" type="button" disabled={it.disabled}
                  onClick={() => { close(false); it.onSelect() }}
                  className={cn(
                    'flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium transition-colors duration-100 outline-none disabled:cursor-not-allowed disabled:opacity-40',
                    it.danger ? 'text-red-600 hover:bg-red-50 focus-visible:bg-red-50' : 'text-foreground hover:bg-accent focus-visible:bg-accent',
                    it.success && 'text-emerald-700 hover:bg-emerald-50 focus-visible:bg-emerald-50',
                  )}
                >
                  {it.icon && <it.icon className="size-4 shrink-0" aria-hidden />}
                  {it.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}
