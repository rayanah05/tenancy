import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../context/AppContext'
import { Icon, StatusBadge } from './ui'

// Each status has its own edge colour on the key tag
const EDGE = { active: 'border-s-[#2E8B57]', inviteSent: 'border-s-brand-300', pending: 'border-s-brand-300', vacant: 'border-s-[#C9A227]' }
const LOOKS = [
  { card: 'bg-brand-600 text-white', sub: 'text-brand-100', chip: 'bg-brand-800' },
  { card: 'bg-brand-500 text-white', sub: 'text-white', chip: 'bg-brand-800' },
  { card: 'bg-brand-200 text-ink', sub: 'text-[#2E3A4F]', chip: 'bg-white/70' },
]
const initials = (name = '') => name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')

// The landlord's properties as keys in a stitched wallet pocket. Pointing at a key (or tabbing to it)
// pulls it up out of the pocket.
export default function KeyPocket({ properties }) {
  const { t } = useTranslation()
  const { user } = useApp()
  const [up, setUp] = useState(null)
  const rented = properties.filter((p) => p.status === 'active').length
  const pull = (id) => ({ onMouseEnter: () => setUp(id), onMouseLeave: () => setUp(null), onFocus: () => setUp(id), onBlur: () => setUp(null) })
  const lift = (id) => (up === id ? '-translate-y-6 -rotate-2 scale-[1.03] shadow-[0_22px_34px_rgba(27,34,48,0.28)]' : 'shadow-[0_-4px_14px_rgba(27,34,48,0.12)]')

  return (
    <section aria-labelledby="pocket-title" className="relative rounded-[28px] border-2 border-dashed border-brand-200 bg-gradient-to-b from-brand-50 to-[#DCE5F4] px-4 pt-5 sm:px-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="pocket-title" className="flex items-center gap-2 font-bold text-brand-700"><Icon name="key" className="h-5 w-5" />{t('pocket.title', { name: user.first })}</h2>
        <span className="text-sm text-ink-muted">{t('pocket.count', { count: properties.length, rented })}</span>
      </div>

      <ul aria-label={t('nav.properties')} className="relative z-[1] pb-5">
        {properties.map((p, i) => {
          const look = LOOKS[i % LOOKS.length]
          const who = p.tenant || (p.status === 'inviteSent' ? p.tenantEmail : '')
          return (
            <li key={p.id} className={`relative ${i ? '-mt-4' : ''}`} style={{ zIndex: up === p.id ? 20 : i + 1 }}>
              <Link to={`/landlord/properties/${p.id}`} {...pull(p.id)}
                className={`block rounded-[20px] border-s-[6px] px-5 pb-6 pt-4 transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(.2,1.3,.4,1)] motion-reduce:transition-none ${EDGE[p.status] || 'border-s-transparent'} ${look.card} ${lift(p.id)}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[17px] font-bold"><span className="tag-ring" aria-hidden="true" />{p.name}</span>
                  <StatusBadge status={p.status} />
                </span>
                <span className={`mt-1 block text-sm ${look.sub}`}>{p.area}<br />{t(`landlord.${p.type}`)}{t('common.sep')}{t('landlord.bedroomCount', { count: p.bedrooms })}</span>
                <span className="mt-2.5 flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 text-sm">
                    {who
                      ? <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${look.chip}`}>{initials(who)}</span>
                      : <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-dashed border-current opacity-70"><Icon name="plus" className="h-3.5 w-3.5" /></span>}
                    <span className="truncate">{who || t('landlord.noTenant')}</span>
                  </span>
                  {p.rent != null && <b className="shrink-0">{t('common.bhd', { amount: p.rent })}<span className={`text-xs font-medium ${look.sub}`}> {t('landing.perMonth')}</span></b>}
                </span>
              </Link>
            </li>
          )
        })}
        <li className="relative -mt-4" style={{ zIndex: up === 'add' ? 20 : properties.length + 1 }}>
          <Link to="/landlord/properties/new" {...pull('add')}
            className={`flex min-h-[64px] items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-brand-300 bg-white/80 font-bold text-brand-700 transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(.2,1.3,.4,1)] motion-reduce:transition-none ${lift('add')}`}>
            <Icon name="plus" className="h-5 w-5" />{t('pocket.addKey')}
          </Link>
        </li>
      </ul>

    </section>
  )
}
