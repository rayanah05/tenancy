import { NavLink, useLocation } from 'react-router-dom'
import { Icon } from './ui'

// One card for a property or a lease: photo and menu on the side, details on top,
// and the open section underneath. On small screens the menu becomes a row of icon tabs.
export function PlaceShell({ title, sub, badge, facts = [], items, menuLabel, children }) {
  const { pathname } = useLocation()
  const active = items.find((it) => (it.end ? pathname === it.to || pathname === `${it.to}/` : pathname.startsWith(it.to))) || items[0]
  const link = ({ isActive }) => `flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 text-[15px] font-semibold transition-colors ${isActive ? 'bg-brand-50 text-brand-700' : 'text-[#3A4555] hover:bg-[#F0F4FA]'}`
  return (
    <div>
      <div className="overflow-hidden rounded-[26px] border border-ink-line bg-white lg:flex">
        <aside className="border-ink-line bg-[#F8FAFD] p-3 lg:w-64 lg:flex-none lg:border-e lg:p-4">
          <div role="img" aria-label={title} className="hidden h-36 place-items-center rounded-[18px] bg-gradient-to-br from-brand-200 to-brand-50 text-brand-500 lg:grid">
            <Icon name="home" className="h-10 w-10" />
          </div>
          <nav aria-label={menuLabel} className="lg:mt-3">
            <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
              {items.map((it) => (
                <li key={it.to} className="flex-none">
                  <NavLink end={it.end} to={it.to} className={link}>
                    <Icon name={it.icon} className="h-[18px] w-[18px]" />{it.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="border-b border-[#DCE4F1] bg-gradient-to-b from-[#EAF0FA] to-[#F4F7FC] px-5 pb-5 pt-5 sm:px-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 dir="auto" className="text-[28px] font-bold leading-tight">{title}</h1>
              {badge}
            </div>
            {sub && <p dir="auto" className="muted mt-1">{sub}</p>}
            {facts.length > 0 && (
              <dl className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
                {facts.map((f) => (
                  <div key={f.label} className="fact rounded-[14px] border border-[#DCE4F1] bg-white px-3.5 py-2.5">
                    <dt className="text-xs text-ink-muted">{f.label}</dt>
                    <dd dir="auto" className="mt-0.5 break-words font-bold leading-snug">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </header>
          <section aria-labelledby="place-section" className="px-5 py-6 sm:px-7">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="h-6 w-1 rounded bg-brand-600" aria-hidden="true" />
              <h2 id="place-section" className="text-[22px] font-bold">{active.label}</h2>
            </div>
            <div key={pathname} className="page-enter">{children}</div>
          </section>
        </div>
      </div>
    </div>
  )
}
