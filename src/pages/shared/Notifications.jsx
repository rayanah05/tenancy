import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import { Icon } from '../../components/ui'
import { apiEnabled } from '../../lib/api'
import { shape } from '../../lib/notifications'

// Each kind of notification has its own soft colour
const TINT = {
  receipt: 'bg-brand-50 text-brand-700',
  wrench: 'bg-[#FDF1E3] text-[#8A4F0F]',
  check: 'bg-ok-bg text-ok-fg',
  key: 'bg-[#E3F1EA] text-[#1D5B3A]',
  bell: 'bg-[#F3E8F7] text-[#6B3A86]',
}

// Sample notifications for the prototype. A real account starts empty until the notifications
// module is connected. `action` is the quick button.
const SAMPLE = [
  { key: 'n1', role: 'landlord', to: '/landlord/properties/flat-12/rent', icon: 'receipt', time: '2h', day: 'today', property: 'Flat 12', action: 'review' },
  { key: 'n2', role: 'landlord', to: '/landlord/properties/flat-4/requests', icon: 'wrench', time: '5h', day: 'today', property: 'Flat 4', action: 'open' },
  { key: 'n3', role: 'tenant', to: '/tenant/lease/receipts', icon: 'check', time: 'yesterday', day: 'yesterday', property: 'Flat 12' },
  { key: 'n5', role: 'tenant', to: '/tenant/lease/pay', icon: 'bell', time: 'yesterday', day: 'yesterday', property: 'Flat 12', action: 'pay' },
  { key: 'n4', role: 'tenant', to: '/tenant/lease/requests/r2', icon: 'wrench', time: '2 Dec', day: 'earlier', property: 'Flat 12', action: 'open' },
]

// One inbox panel: tabs with counts, group by day (a timeline) or by property, and quick buttons
export default function Notifications() {
  const { t, i18n } = useTranslation()
  const { notify, unread, unreadIds, markRead, markAllRead, notifs } = useApp()
  const ITEMS = apiEnabled ? notifs.map((n) => shape(n, i18n.language)) : SAMPLE
  // Sample items use the old n1..n5 texts; real ones use notifs.k.<kind> with their values
  const title = (n) => (n.text ? t(`notifs.k.${n.text}.title`, n.values) : t(`notifs.${n.key}`))
  const sub = (n) => (n.text ? t(`notifs.k.${n.text}.sub`, n.values) : t(`notifs.${n.key}Sub`))
  const [filter, setFilter] = useState('all')
  const [by, setBy] = useState('day')
  const shown = ITEMS.filter((n) => filter === 'all' || n.role === filter)
  const groups = by === 'day'
    ? ['today', 'yesterday', 'earlier'].map((d) => [d, t(`notifs.${d}`), shown.filter((n) => n.day === d)])
    : [...new Set(shown.map((n) => n.property))].map((p) => [p, p, shown.filter((n) => n.property === p)])
  const count = (r) => ITEMS.filter((n) => r === 'all' || n.role === r).length
  const tabs = [['all', t('common.all')], ['landlord', t('nav.landlord')], ['tenant', t('nav.tenant')]]

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-center gap-4">
        <span className="bell relative grid h-[60px] w-[60px] shrink-0 place-items-center rounded-[18px] bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-[0_8px_18px_rgba(44,79,158,0.28)]" aria-hidden="true">
          <Icon name="bell" className="h-7 w-7" />
          {unread > 0 && <span className="badge-pop absolute -end-2 -top-2 grid h-[22px] min-w-[22px] place-items-center rounded-full border-2 border-canvas bg-bad-fg px-1 text-xs font-bold">{unread}</span>}
        </span>
        <div>
          <h1 className="h-page">{t('notifs.title')}</h1>
          <p className="muted">{unread ? t('notifs.newCount', { count: unread }) : t('notifs.allRead')}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-[22px] border border-ink-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F6] px-3 py-3 sm:px-4">
          <div role="group" aria-label={t('notifs.filter')} className="flex gap-0.5 rounded-xl bg-ink-soft p-1">
            {tabs.map(([v, label]) => (
              <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}
                className={`press inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors ${filter === v ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-muted hover:text-ink'}`}>
                {label}<span className={`rounded-full px-1.5 text-xs font-bold ${filter === v ? 'bg-brand-600 text-white' : 'bg-white text-[#3A4555]'}`}>{count(v)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label={t('notifs.groupBy')} className="flex items-center gap-2">
              <span className="text-sm text-ink-muted" aria-hidden="true">{t('notifs.groupBy')}</span>
              <span className="flex rounded-lg border border-ink-line p-0.5">
                {[['day', t('notifs.byDay')], ['property', t('notifs.byProperty')]].map(([v, label]) => (
                  <button key={v} type="button" aria-pressed={by === v} onClick={() => setBy(v)}
                    className={`min-h-[34px] rounded-md px-3 text-sm font-semibold transition-colors ${by === v ? 'bg-brand-600 text-white' : 'text-ink-muted hover:text-ink'}`}>{label}</button>
                ))}
              </span>
            </div>
            <button type="button" onClick={() => { markAllRead(); notify(t('notifs.marked')) }} disabled={unread === 0}
              className="min-h-[40px] rounded-lg px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:text-ink-muted disabled:hover:bg-transparent">{t('notifs.markAll')}</button>
          </div>
        </div>

        <div key={`${filter}-${by}`} className="page-enter pb-2">
          {shown.length === 0 && (
            <div className="grid place-items-center px-6 py-12 text-center">
              <span className="float grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-700" aria-hidden="true"><Icon name="bell" className="h-6 w-6" /></span>
              <p className="mt-3 font-bold">{t('notifs.emptyTitle')}</p>
              <p className="mt-1 max-w-sm text-sm text-ink-muted">{t('notifs.emptyText')}</p>
            </div>
          )}
          {groups.filter(([, , list]) => list.length).map(([key, label, list]) => (
            <section key={key} aria-labelledby={`g-${key}`}>
              <h2 id={`g-${key}`} className="ms-[60px] mt-3 text-xs font-bold uppercase tracking-[0.15em] text-ink-muted">
                {by === 'day' ? label : <span className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-3 py-1 normal-case tracking-normal text-white"><span className="tag-ring" aria-hidden="true" />{label}</span>}
              </h2>
              <ul className="relative mt-1">
                <span aria-hidden="true" className="absolute bottom-3 start-[36px] top-3 w-0.5 bg-[#E3E9F3]" />
                {list.map((n) => {
                  const isNew = unreadIds.includes(n.key)
                  return (
                    <li key={n.key} className={`rise group relative flex items-center gap-3.5 py-3 pe-4 ps-5 transition-colors hover:bg-[#EEF3FB] ${isNew ? 'bg-[#F7F9FD]' : ''}`}>
                      <span className={`relative grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full ring-4 ring-white transition-transform duration-300 group-hover:scale-110 ${TINT[n.icon]}`}><Icon name={n.icon} className="h-4 w-4" /></span>
                      <Link to={n.to} onClick={() => markRead(n.key)} className="min-w-0 flex-1 after:absolute after:inset-0 after:content-['']">
                        <span dir="auto" className={`block text-[15px] ${isNew ? 'font-bold' : 'font-medium'}`}>{title(n)}</span>
                        <span dir="auto" className="mt-0.5 block text-[13px] text-ink-muted">{[sub(n), n.property, t(`nav.${n.role}`)].filter(Boolean).join(t('common.sep'))}</span>
                      </Link>
                      <span className="flex items-center gap-2 whitespace-nowrap text-xs text-ink-muted">
                        {n.time === 'yesterday' ? t('notifs.yesterday') : n.time}
                        {isNew && <span className="h-2 w-2 rounded-full bg-brand-600"><span className="sr-only">{t('notifs.unread')}</span></span>}
                      </span>
                      {n.action && (
                        <Link to={n.to} onClick={() => markRead(n.key)} className={`press relative z-10 inline-flex min-h-[36px] shrink-0 items-center rounded-full px-3.5 text-sm font-bold sm:px-4 ${n.action === 'open' ? 'bg-brand-50 text-brand-700 hover:bg-brand-100' : 'bg-brand-600 text-white hover:bg-brand-700'}`}
                          aria-label={`${t(`notifs.${n.action}`)}: ${title(n)}`}>{t(`notifs.${n.action}`)}</Link>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-muted"><Link to="/settings" className="font-semibold text-brand-700 hover:underline">{t('notifs.remindersLink')}</Link></p>
    </div>
  )
}
