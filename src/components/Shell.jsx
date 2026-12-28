import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Building2, ClipboardCheck, CreditCard, LayoutDashboard, LogOut, Menu as MenuIcon, Moon, Receipt, Settings, Sun, X } from 'lucide-react'
import { useStore } from '@/store'
import { Logo } from '@/components/Logo'
import { Avatar, Toasts } from '@/components/ui/misc'
import { cn } from '@/lib/utils'
import { publicAssetUrl } from '@/lib/api'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/accounts', label: 'B2B Accounts', icon: Building2 },
  { to: '/requests', label: 'Change Requests', icon: ClipboardCheck, badge: true },
  { to: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/invoices', label: 'Invoices', icon: Receipt },
  { to: '/settings', label: 'Settings', icon: Settings },
]
const TITLES = { '/': 'Dashboard', '/accounts': 'B2B Accounts', '/requests': 'Change Requests', '/subscriptions': 'Subscriptions', '/invoices': 'Invoices', '/settings': 'Settings' }
const THEME_KEY = 'fluxone-super-admin-theme'
const TOOL_BUTTON = 'grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground'

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

function SidebarAccount({ theme, onThemeChange, onSignOut }) {
  const { profile } = useStore()

  return (
    <div className="m-3 mt-auto rounded-xl border border-border bg-card p-2.5">
      <div role="group" aria-label="Color theme" className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1">
        {THEMES.map(({ value, label, icon: Icon }) => (
          <button key={value} type="button" onClick={() => onThemeChange(value)}
            aria-label={label + ' mode'} aria-pressed={theme === value}
            className={cn(
              'inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              theme === value
                ? 'bg-card font-semibold text-primary shadow-xs ring-1 ring-border'
                : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
            )}>
            <Icon className="size-3.5 shrink-0" aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <div className="mt-2.5 flex items-center gap-2.5 border-t border-border pt-2.5">
        <Avatar name={profile.name} src={publicAssetUrl(profile.image)} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold">{profile.name}</p>
          <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
        </div>
        <button type="button" onClick={onSignOut} aria-label="Log out" title="Log out" className={TOOL_BUTTON}>
          <LogOut className="size-[18px]" aria-hidden />
        </button>
      </div>
    </div>
  )
}

function DesktopSidebar({ theme, onThemeChange, onSignOut }) {
  const { unseenRequestCount } = useStore()
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-5"><Logo /></div>
      <nav aria-label="Main" className="flex-1 space-y-1 px-3">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => cn('group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors duration-150', isActive ? 'text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="nav-active" transition={{ type: 'spring', duration: 0.4, bounce: 0 }} className="absolute inset-0 rounded-xl bg-accent">
                  <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-r-full bg-primary" />
                </motion.span>}
                <n.icon className={cn('relative size-[18px] transition-transform duration-200 group-hover:scale-110', isActive && 'text-primary')} aria-hidden />
                <span className="relative flex-1">{n.label}</span>
                {n.badge && unseenRequestCount > 0 && (
                  <motion.span key={unseenRequestCount} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                    className="tnum relative grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground" aria-label={`${unseenRequestCount} new`}>{unseenRequestCount}</motion.span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <SidebarAccount theme={theme} onThemeChange={onThemeChange} onSignOut={onSignOut} />
    </div>
  )
}
function DrawerNavigation({ onNavigate }) {
  const { unseenRequestCount } = useStore()

  return (
    <nav aria-label="Main" className="space-y-1.5 px-3">
      {NAV.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) => cn(
            'relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors',
            isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <Icon className="size-[18px] shrink-0" aria-hidden />
          <span>{label}</span>
          {badge && unseenRequestCount > 0 && (
            <span className="tnum ml-auto min-w-5 rounded-full bg-primary px-1 text-center text-[10px] leading-4 font-bold text-primary-foreground" aria-label={unseenRequestCount + ' new'}>{unseenRequestCount}</span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

export function Shell() {
  const { logout } = useStore()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [drawer, setDrawer] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light')
  const main = useRef(null)
  const first = useRef(true)
  const menuTrigger = useRef(null)
  const drawerClose = useRef(null)
  const base = '/' + pathname.split('/')[1]
  const title = pathname.startsWith('/accounts/') ? 'Company details' : TITLES[base] || 'Flux One'

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem(THEME_KEY, theme)
    return () => document.documentElement.classList.remove('dark')
  }, [theme])

  useEffect(() => {
    document.title = title + ' · Flux One Super Admin'
    if (first.current) { first.current = false; return }
    main.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [pathname, title])

  useEffect(() => {
    if (!drawer) return
    const wrap = document.getElementById('app-wrap')
    const desktop = window.matchMedia('(min-width: 64rem)')
    const trigger = menuTrigger.current
    wrap?.setAttribute('inert', '')
    drawerClose.current?.focus()
    const esc = (e) => { if (e.key === 'Escape') setDrawer(false) }
    const closeOnDesktop = (e) => { if (e.matches) setDrawer(false) }
    window.addEventListener('keydown', esc)
    desktop.addEventListener('change', closeOnDesktop)
    return () => {
      wrap?.removeAttribute('inert')
      window.removeEventListener('keydown', esc)
      desktop.removeEventListener('change', closeOnDesktop)
      trigger?.focus()
    }
  }, [drawer])

  function signOut() {
    logout()
    navigate('/login')
  }

  return (
    <>
      <div id="app-wrap" className="flex min-h-dvh bg-card">
        <a href="#main" className="sr-only z-[80] rounded-xl bg-card px-4 py-2 text-sm font-semibold shadow-pop focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] overflow-y-auto border-r border-border bg-card lg:block print:hidden">
          <DesktopSidebar theme={theme} onThemeChange={setTheme} onSignOut={() => setConfirmLogout(true)} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col lg:ml-[264px] print:ml-0">
          <main id="main" ref={main} tabIndex={-1} className="flex-1 border-t border-border bg-background outline-none lg:rounded-tl-3xl lg:border-l print:rounded-none print:border-0">
            <div className="px-3 pt-3 sm:px-8 lg:hidden print:hidden">
              <button ref={menuTrigger} type="button" onClick={() => setDrawer(true)} aria-label="Open navigation" aria-expanded={drawer}
                className={cn(TOOL_BUTTON, 'border border-border bg-card')}><MenuIcon className="size-5" aria-hidden /></button>
            </div>
            <motion.div key={pathname.split('/').slice(0, 2).join('/')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}
              className="px-3 py-3 sm:px-8 sm:py-9 xl:px-14 xl:py-12">
              <Outlet />
            </motion.div>
          </main>
        </div>
      </div>
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} aria-hidden />
            <motion.aside role="dialog" aria-modal="true" aria-label="Navigation" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
              transition={{ type: 'spring', duration: 0.45, bounce: 0 }} className="absolute inset-y-0 left-0 flex w-[286px] max-w-[85vw] flex-col overflow-y-auto border-r border-border bg-card shadow-pop">
              <div className="flex items-center justify-between gap-3 px-4 py-4">
                <Logo />
                <button ref={drawerClose} type="button" aria-label="Close navigation" onClick={() => setDrawer(false)} className={TOOL_BUTTON}><X className="size-5" aria-hidden /></button>
              </div>
              <DrawerNavigation onNavigate={() => setDrawer(false)} />
              <SidebarAccount theme={theme} onThemeChange={setTheme} onSignOut={() => setConfirmLogout(true)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
      <Dialog open={confirmLogout} onClose={() => setConfirmLogout(false)} size="sm"
        title="Log out?" description="You’ll need to sign in again to access Super Admin."
        footer={
          <>
            <Button variant="secondary" data-autofocus onClick={() => setConfirmLogout(false)}>Cancel</Button>
            <Button onClick={signOut}>Log out</Button>
          </>
        }
      />
      <Toasts />
    </>
  )
}
