import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Building2, ClipboardCheck, LayoutDashboard, LogOut, Menu as MenuIcon, Settings, X } from 'lucide-react'
import { useStore } from '@/store'
import { Logo } from '@/components/Logo'
import { Avatar, Toasts } from '@/components/ui/misc'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/accounts', label: 'B2B Accounts', icon: Building2 },
  { to: '/requests', label: 'Change Requests', icon: ClipboardCheck, badge: true },
  { to: '/settings', label: 'Settings', icon: Settings },
]
const TITLES = { '/': 'Dashboard', '/accounts': 'B2B Accounts', '/requests': 'Change Requests', '/settings': 'Settings' }

function SidebarBody({ onNavigate }) {
  const { pendingCount, profile, logout } = useStore()
  const navigate = useNavigate()
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-5"><Logo /></div>
      <nav aria-label="Main" className="flex-1 space-y-1 px-3">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate}
            className={({ isActive }) => cn('group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors duration-150', isActive ? 'text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="nav-active" transition={{ type: 'spring', duration: 0.4, bounce: 0 }} className="absolute inset-0 rounded-xl bg-accent">
                  <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-r-full bg-primary" />
                </motion.span>}
                <n.icon className={cn('relative size-[18px] transition-transform duration-200 group-hover:scale-110', isActive && 'text-primary')} aria-hidden />
                <span className="relative flex-1">{n.label}</span>
                {n.badge && pendingCount > 0 && (
                  <motion.span key={pendingCount} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                    className="tnum relative grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-white" aria-label={`${pendingCount} pending`}>{pendingCount}</motion.span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 flex items-center gap-3 rounded-2xl bg-muted/70 p-2.5">
        <Avatar name={profile.name} src={profile.image} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold">{profile.name}</p>
          <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
        </div>
        <button type="button" aria-label="Log out" onClick={() => { logout(); navigate('/login') }}
          className="grid size-10 place-items-center rounded-xl text-muted-foreground transition-[background-color,color,scale] duration-150 hover:bg-white hover:text-red-600 active:scale-[0.96]"><LogOut className="size-[18px]" aria-hidden /></button>
      </div>
    </div>
  )
}

export function Shell() {
  const { pathname } = useLocation()
  const [drawer, setDrawer] = useState(false)
  const main = useRef(null)
  const first = useRef(true)

  useEffect(() => {
    const base = '/' + pathname.split('/')[1]
    document.title = `${(pathname.startsWith('/accounts/') ? 'Company details' : TITLES[base]) || 'Flux One'} · Flux One Super Admin`
    if (first.current) { first.current = false; return }
    main.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [pathname])

  useEffect(() => {
    if (!drawer) return
    const wrap = document.getElementById('app-wrap')
    wrap?.setAttribute('inert', '')
    const esc = (e) => e.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', esc)
    return () => { wrap?.removeAttribute('inert'); window.removeEventListener('keydown', esc) }
  }, [drawer])

  return (
    <>
      <a href="#main" className="sr-only z-[80] rounded-xl bg-white px-4 py-2 text-sm font-semibold shadow-pop focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <div id="app-wrap">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] bg-white shadow-[1px_0_0_hsl(214_32%_91%)] lg:block"><SidebarBody /></aside>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-white/85 px-4 shadow-[0_1px_0_hsl(214_32%_91%)] backdrop-blur-md lg:hidden">
          <Logo />
          <button type="button" onClick={() => setDrawer(true)} aria-label="Open navigation" aria-expanded={drawer}
            className="grid size-11 place-items-center rounded-xl transition-[background-color,scale] duration-150 hover:bg-muted active:scale-[0.96]"><MenuIcon className="size-5" aria-hidden /></button>
        </header>
        <main id="main" ref={main} tabIndex={-1} className="min-h-dvh outline-none lg:pl-[264px]">
          <motion.div key={pathname.split('/').slice(0, 2).join('/')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}
            className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
            <Outlet />
          </motion.div>
        </main>
      </div>
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} onClick={() => setDrawer(false)} aria-hidden />
            <motion.aside role="dialog" aria-modal="true" aria-label="Navigation" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%', transition: { duration: 0.2, ease: 'easeOut' } }}
              transition={{ type: 'spring', duration: 0.45, bounce: 0 }} className="absolute inset-y-0 left-0 w-[286px] max-w-[85vw] bg-white shadow-pop">
              <button type="button" aria-label="Close navigation" onClick={() => setDrawer(false)} className="absolute top-4 right-3 grid size-10 place-items-center rounded-xl hover:bg-muted"><X className="size-5" aria-hidden /></button>
              <SidebarBody onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
      <Toasts />
    </>
  )
}
