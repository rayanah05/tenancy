import { useEffect, useRef } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../context/AppContext'
import { Avatar, Icon, Wordmark } from './ui'
import { api, apiEnabled } from '../lib/api'

// The little house hops every time you move to another page
function Logo({ to = '/' }) {
  const { pathname } = useLocation()
  return (
    <Link to={to} className="flex min-h-[44px] items-center rounded-xl px-1">
      <Wordmark className="text-[30px] sm:text-[32px]" hopKey={pathname} />
    </Link>
  )
}

function LangToggle() {
  const { t, i18n } = useTranslation()
  const { user, setUser } = useApp()
  const next = i18n.language === 'ar' ? 'en' : 'ar'
  // When logged in, the choice is saved to the account too, so a reload keeps it
  const change = () => {
    i18n.changeLanguage(next)
    if (apiEnabled && user) api('/api/me', { method: 'PATCH', body: { language: next } }).then((d) => setUser(d.user)).catch(() => {})
  }
  return (
    <button type="button" onClick={change}
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-ink hover:bg-ink-soft">
      <Icon name="globe" className="h-4 w-4" /><span className="sr-only">{t('nav.langPrefix')} </span><span lang={next}>{t('nav.switchLang')}</span>
    </button>
  )
}

function SkipLink() {
  const { t } = useTranslation()
  return <a href="#main" className="sr-only z-50 rounded-xl bg-white px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:start-3 focus:top-3">{t('nav.skip')}</a>
}



function Toast() {
  const { t } = useTranslation()
  const { toast, clearToast } = useApp()
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 lg:bottom-6">
      {toast && (
        <div key={toast} className="toast-in pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-lg">
          <Icon name="check" className="h-5 w-5 shrink-0 text-brand-100" /><span>{toast}</span>
          <button type="button" onClick={clearToast} className="ms-2 rounded p-1 hover:bg-white/10" aria-label={t('common.close')}><Icon name="x" className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  )
}

/* ---------- Public pages (landing, auth) ---------- */
export function PublicLayout() {

  const { t } = useTranslation()
  const { pathname } = useLocation()
  return (
    <div className="min-h-screen bg-canvas">
      <SkipLink />
      <header>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />
          <div className="flex items-center gap-1">
            <LangToggle />
            {pathname === '/' && <Link to="/login" className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">{t('landing.login')}</Link>}
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:py-12 focus:outline-none"><div key={pathname} className="page-enter"><Outlet /></div></main>
    </div>
  )
}

/* ---------- Signed-in pages ---------- */
const NAV = {
  landlord: [
    { to: '/landlord', end: true, icon: 'home', key: 'nav.dashboard', short: 'nav.home' },
    { to: '/landlord/properties', icon: 'building', key: 'nav.properties' },
    { to: '/notifications', icon: 'bell', key: 'nav.notifications', desktopOnly: true },
    { to: '/settings', icon: 'cog', key: 'nav.settings' },
  ],
  tenant: [
    { to: '/tenant', end: true, icon: 'home', key: 'nav.dashboard', short: 'nav.home' },
    { to: '/tenant/lease', icon: 'key', key: 'nav.myLease' },
    { to: '/notifications', icon: 'bell', key: 'nav.notifications', desktopOnly: true },
    { to: '/settings', icon: 'cog', key: 'nav.settings' },
  ],
}
// Top-level pages show the logo on mobile; deeper pages show a back button
// Only the two dashboards are "home"; every other page gets a Back button
const TOP = ['/landlord', '/tenant']
const parentOf = (path) => path.replace(/\/[^/]+$/, '') || '/'
// Inside one property or the tenant's lease, Back leaves the whole card (not the previous section)
// Sections inside one property (or the tenant's lease) share one page; only the section content animates
const pageKey = (path) => path.replace(/^(\/landlord\/properties\/[^/]+)\/(leases|rent|receipts|requests)\/?$/, '$1').replace(/^\/tenant\/lease\/(pay|history|receipts|requests)\/?$/, '/tenant/lease')
const placeExit = (path) => (/^\/landlord\/properties\/[^/]+(\/(leases|rent|receipts|requests))?\/?$/.test(path) && !path.endsWith('/new') ? '/landlord/properties'
  : /^\/tenant\/lease(\/(pay|history|receipts|requests))?\/?$/.test(path) ? '/tenant' : null)

export function RoleSwitch({ className = '' }) {
  const { t } = useTranslation()
  const { mode, user } = useApp()
  if (!user.roles.includes('landlord') || !user.roles.includes('tenant')) return null
  const opt = (m, to, icon) => (
    <Link to={to} aria-current={mode === m ? 'true' : undefined}
      className={`press flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-300 ${mode === m ? 'bg-white text-brand-700 shadow-[0_2px_6px_rgba(27,34,48,0.10)]' : 'text-ink-muted hover:text-ink'}`}>
      <Icon name={icon} className="h-4 w-4" />{t(`nav.${m}`)}
    </Link>
  )
  return (
    <div role="group" aria-label={t('nav.mode')} className={`flex rounded-2xl bg-brand-50 p-1 ${className}`}>
      {opt('landlord', '/landlord', 'building')}{opt('tenant', '/tenant', 'key')}
    </div>
  )
}

export function AppLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { mode, setMode, user, session, unread } = useApp()
  useEffect(() => {
    if (pathname.startsWith('/landlord')) setMode('landlord')
    else if (pathname.startsWith('/tenant')) setMode('tenant')
  }, [pathname, setMode])
  // After in-app navigation, move focus to the new page content (screen readers announce it).
  // Not on first load, so the first Tab still reaches the skip link.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    document.getElementById('main')?.focus({ preventScroll: true }); window.scrollTo(0, 0)
  }, [pathname])
  // Private pages need a session; send visitors to log in and bring them back afterwards
  if (session === 'loading') return <p role="status" className="p-8 text-center text-ink-muted">{t('common.loading')}</p>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname + window.location.search)}`} replace />
  const items = NAV[mode]
  const isTop = TOP.includes(pathname)
  const home = mode === 'landlord' ? '/landlord' : '/tenant'

  return (
    <div className="min-h-screen lg:flex">
      <SkipLink />
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[270px] shrink-0 border-e border-ink-line bg-white lg:flex lg:flex-col">
        <div className="flex h-20 items-center px-5"><Logo to={home} /></div>
        <div className="px-4"><RoleSwitch className="!bg-brand-50" /></div>
        <nav aria-label={t('nav.main')} className="mt-4 flex-1 px-3">
          <ul className="space-y-1">
            {items.map((it) => (
              <li key={it.to}>
                <NavLink to={it.to} end={it.end} className={({ isActive }) => `nav-item flex min-h-[46px] items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium transition-colors duration-200 ${isActive ? 'bg-brand-50 font-semibold text-brand-800 shadow-[inset_3px_0_0_#2C4F9E] rtl:shadow-[inset_-3px_0_0_#2C4F9E]' : 'text-ink hover:bg-[#F0F4FA]'}`}>
                  <Icon name={it.icon} /><span className="flex-1">{t(it.key)}</span>
                  {it.to === '/notifications' && unread > 0 && (
                    <span className="badge-pop rounded-full bg-bad-fg px-2 py-0.5 text-xs font-bold text-white">{unread}<span className="sr-only"> {t('notifs.unread')}</span></span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {/* Who is logged in, and which side of the app they are using */}
        <Link to="/settings/profile" className="lift m-3 flex items-center gap-3 rounded-2xl bg-canvas p-2.5 hover:bg-brand-50">
          <Avatar user={user} size={40} />
          <span className="min-w-0"><span className="block truncate text-sm font-semibold">{user.name}</span><span className="block text-xs text-ink-muted">{t(`nav.${mode}`)}</span></span>
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 bg-canvas/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4">
            <div>
              {/* Inner pages get a back button on every screen size; top pages show the logo on phones */}
              {isTop ? <div className="lg:hidden"><Logo to={home} /></div> : (
                <button type="button" onClick={() => (placeExit(pathname) ? navigate(placeExit(pathname)) : window.history.state?.idx > 0 ? navigate(-1) : navigate(parentOf(pathname)))}
                  className="inline-flex min-h-[44px] items-center gap-2.5 rounded-xl pe-3 text-sm font-semibold text-ink">
                  <span className="grid h-11 w-11 place-items-center rounded-full border border-ink-line bg-white hover:border-brand-300"><Icon name="back" flip /></span>
                  <span className="text-ink-muted">{t('nav.back')}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-1">
              <LangToggle />
              <Link to="/notifications" className="bell relative grid h-11 w-11 place-items-center rounded-full border border-ink-line bg-white transition-colors hover:bg-ink-soft" aria-label={unread ? `${t('nav.openNotifications')}, ${t('nav.unread', { count: unread })}` : t('nav.openNotifications')}>
                <Icon name="bell" />
                {unread > 0 && <span key={unread} className="badge-pop pulse-dot absolute -end-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-bad-fg px-1 text-[11px] font-bold leading-none text-white ring-2 ring-canvas" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
              </Link>
            </div>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 focus:outline-none lg:pb-12">
          <div key={pageKey(pathname)} className="page-enter"><Outlet /></div>
        </main>
      </div>

      {/* Mobile bottom tabs */}
      <nav aria-label={t('nav.main')} className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-line bg-white lg:hidden">
        <ul className="mx-auto flex max-w-md justify-around">
          {items.filter((i) => !i.desktopOnly).map((it) => (
            <li key={it.to} className="flex-1">
              <NavLink to={it.to} end={it.end} className={({ isActive }) => `nav-item group flex min-h-[64px] flex-col items-center justify-center gap-1 text-xs transition-colors ${isActive ? 'font-semibold text-brand-700' : 'font-medium text-ink-muted'}`}>
                <span className="rounded-full px-4 py-0.5 transition-colors duration-300 group-aria-[current=page]:bg-brand-50"><Icon name={it.icon} /></span>{t(it.short || it.key)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <Toast />
    </div>
  )
}

export { Toast }
