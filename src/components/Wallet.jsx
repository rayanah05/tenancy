import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, StatusBadge } from './ui'
import { useWallet, walletMotion } from './useWallet'

// The key wallet: every property is a key tag, stacked with a small overlap.
// Hover the stack and the tags scatter, each tilting its own way; rest on one for
// a moment (or tab to it) and it comes forward with its details.
const looks = ['bg-brand-600 text-white', 'bg-brand-500 text-white', 'bg-brand-200 text-ink']
const subLooks = ['text-brand-100', 'text-white', 'text-[#2E3A4F]']

export default function Wallet({ properties, label }) {
  const { t } = useTranslation()
  const wallet = useWallet()
  return (
    <ul aria-label={label} className="flex flex-col py-2" {...wallet.stack}>
      {properties.map((p, i) => {
        const c = wallet.card(i)
        return (
          <li key={p.id} className={`${i ? '-mt-4' : ''} ${walletMotion}`} style={c.style}>
            <Link to={`/landlord/properties/${p.id}`} onMouseEnter={c.onMouseEnter} onMouseLeave={c.onMouseLeave} onFocus={c.onFocus} onBlur={c.onBlur}
              className={`block rounded-[20px] px-[18px] pt-4 shadow-[0_-4px_12px_rgba(27,34,48,0.10)] transition-shadow ${c.isBig ? 'pb-4 shadow-[0_18px_34px_rgba(27,34,48,0.22)]' : i === properties.length - 1 ? 'pb-4' : 'pb-8'} ${looks[i % 3]}`}>
              <span className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-base font-bold"><span className="tag-ring" aria-hidden="true" />{p.name}</span>
                <StatusBadge status={p.status} />
              </span>
              <span className={`mt-1.5 block text-sm ${subLooks[i % 3]}`}>{p.area}<br />{t(`landlord.${p.type}`)}{t('common.sep')}{t('landlord.bedroomCount', { count: p.bedrooms })}</span>
              <span className="mt-1.5 flex justify-between gap-3 text-sm">
                <span>{p.tenant || (p.status === 'inviteSent' ? p.tenantEmail : t('landlord.noTenant'))}</span>
                {p.rent != null && <span className="font-bold">{t('common.bhd', { amount: p.rent })}</span>}
              </span>
              <span aria-hidden={!c.isBig} className={`grid transition-[grid-template-rows,opacity] duration-700 motion-reduce:transition-none ${c.isBig ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                <span className="overflow-hidden">
                  <span className={`mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-sm ${i % 3 === 2 ? 'border-ink/15' : 'border-white/25'}`}>
                    <span><span className={`block text-xs ${subLooks[i % 3]}`}>{t('place.due')}</span><b>{p.dueDay ? t('place.day', { day: p.dueDay }) : '—'}</b></span>
                    <span><span className={`block text-xs ${subLooks[i % 3]}`}>{t('property.leasePeriod')}</span><b>{p.end ? `${p.start} → ${p.end}` : '—'}</b></span>
                  </span>
                  <span className={`mt-3 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold ${i % 3 === 2 ? 'bg-ink text-white' : 'bg-white text-brand-700'}`}>{t('common.open')} <Icon name="chevron" className="h-4 w-4" flip /></span>
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

// Fanned wallet for the dashboard, the same motion as the landing page:
// tags rest in a fan, scatter wider on hover, and the one you rest on opens with its details.
const FAN_REST = ['rotate(-6deg)', 'rotate(3deg)', 'rotate(-2deg)']
const FAN_OPEN = ['translate(-40px, -26px) rotate(-12deg)', 'translate(42px, -6px) rotate(9deg)', 'translate(-28px, 10px) rotate(-5deg)']
const FAN_LOOKS = ['bg-brand-200 text-ink', 'bg-brand-300 text-ink', 'bg-brand-500 text-white']
const FAN_INSET = ['inset-x-8', 'inset-x-4', 'inset-x-2']

export function WalletFan({ properties, label, max = 4 }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [big, setBig] = useState(-1)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  const shown = properties.slice(-max)
  const last = shown.length - 1
  const step = 46
  const enter = (i) => { clearTimeout(timer.current); setOpen(true); timer.current = setTimeout(() => setBig(i), 600) }
  const leave = () => { clearTimeout(timer.current); setBig(-1) }
  return (
    <ul aria-label={label} className="relative mx-auto w-full max-w-[460px]" style={{ height: last * step + 190 }}
      onMouseEnter={() => setOpen(true)} onMouseLeave={() => { clearTimeout(timer.current); setOpen(false); setBig(-1) }}>
      {shown.map((p, i) => {
        const front = i === last
        const back = last - i - 1 // 0 = right behind the front tag
        const isBig = big === i
        const look = front ? 'bg-brand-600 text-white' : FAN_LOOKS[(FAN_LOOKS.length - 1 - back + FAN_LOOKS.length * 3) % FAN_LOOKS.length]
        const light = look.includes('text-white')
        const transform = isBig ? 'translateY(-8px) scale(1.06)' : open
          ? (front ? 'translate(-6px, 30px) rotate(-3deg)' : FAN_OPEN[back % FAN_OPEN.length])
          : (front ? 'none' : FAN_REST[back % FAN_REST.length])
        return (
          <li key={p.id} className={`absolute ${front ? 'inset-x-0' : FAN_INSET[Math.min(back, 2)]} transition-[transform,opacity] duration-[1400ms] ease-[cubic-bezier(.2,.9,.25,1.1)] motion-reduce:transition-none`}
            style={{ top: i * step, transform, zIndex: isBig ? 40 : i + 1, opacity: big >= 0 && !isBig ? 0.5 : 1 }}>
            <Link to={`/landlord/properties/${p.id}`} onMouseEnter={() => enter(i)} onMouseLeave={leave} onFocus={() => { setOpen(true); setBig(i) }} onBlur={leave}
              className={`flex flex-col rounded-[22px] px-5 py-4 ${front ? 'min-h-[170px] shadow-[0_12px_28px_rgba(27,34,48,0.20)]' : 'min-h-[120px] shadow-[0_-4px_14px_rgba(27,34,48,0.10)]'} ${isBig ? 'shadow-[0_20px_40px_rgba(27,34,48,0.28)]' : ''} ${look}`}>
              <span className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[17px] font-bold"><span className="tag-ring" aria-hidden="true" />{p.name}</span>
                <StatusBadge status={p.status} />
              </span>
              {front && !isBig && (
                <span className="mt-auto flex items-end justify-between gap-3 pt-6">
                  <span className="text-sm text-brand-100">{p.tenant || (p.status === 'inviteSent' ? p.tenantEmail : t('landlord.noTenant'))}</span>
                  {p.rent != null && <span className="text-3xl font-bold">{t('common.bhd', { amount: p.rent })}</span>}
                </span>
              )}
              <span aria-hidden={!isBig} className={`grid transition-[grid-template-rows,opacity] duration-700 motion-reduce:transition-none ${isBig ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                <span className="overflow-hidden">
                  <span className={`mt-2 block text-sm ${light ? 'text-brand-100' : 'text-[#2E3A4F]'}`}>{p.area}<br />{t(`landlord.${p.type}`)}{t('common.sep')}{t('landlord.bedroomCount', { count: p.bedrooms })}</span>
                  <span className={`mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-sm ${light ? 'border-white/25' : 'border-ink/15'}`}>
                    <span><span className={`block text-xs ${light ? 'text-brand-100' : 'text-[#2E3A4F]'}`}>{t('property.tenant')}</span><b>{p.tenant || p.tenantEmail || t('landlord.noTenant')}</b></span>
                    <span><span className={`block text-xs ${light ? 'text-brand-100' : 'text-[#2E3A4F]'}`}>{t('property.monthlyRent')}</span><b>{p.rent != null ? t('common.bhd', { amount: p.rent }) : '—'}</b></span>
                  </span>
                  <span className={`mt-3 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold ${light ? 'bg-white text-brand-700' : 'bg-ink text-white'}`}>{t('common.open')} <Icon name="chevron" className="h-4 w-4" flip /></span>
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
