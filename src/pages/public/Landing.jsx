import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ButtonLink, Icon } from '../../components/ui'

export default function Landing() {
  const { t } = useTranslation()
  const features = [['rent', 'receipt', 'f1t', 'f1'], ['receipts', 'download', 'f2t', 'f2'], ['repairs', 'wrench', 'f3t', 'f3']]
  return (
    <>
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t('landing.title')}</h1>
          <p className="mt-4 max-w-xl text-lg text-ink-muted">{t('landing.subtitle')}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink to="/register" className="sm:w-48">{t('landing.create')}</ButtonLink>
            <ButtonLink to="/login" variant="secondary" className="sm:w-48">{t('landing.login')}</ButtonLink>
          </div>
          <p className="muted mt-4">{t('landing.oneAccount')}</p>
        </div>
        {/* Illustration: a fanned wallet of key tags. Hover to scatter them; rest on one to open it. */}
        <WalletArt />
      </section>
      <section aria-labelledby="features" className="mt-16">
        <h2 id="features" className="sr-only">Features</h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {features.map(([k, icon, title, text]) => (
            <li key={k} className="card lift group">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name={icon} /></span>
              <h3 className="mt-3 font-semibold">{t(`landing.${title}`)}</h3>
              <p className="muted mt-1">{t(`landing.${text}`)}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

const ART = [
  { name: 'Villa 2', box: 'inset-x-8 top-1 h-[120px] bg-brand-200 text-ink', rest: 'rotate(-6deg)', fan: 'translate(-46px, -30px) rotate(-13deg)', badge: null, more: ['Saar, 4 bedrooms', 'BHD 450'] },
  { name: 'Flat 4', box: 'inset-x-4 top-11 h-[120px] bg-brand-300 text-ink', rest: 'rotate(3deg)', fan: 'translate(44px, -6px) rotate(9deg)', badge: 'pending', more: ['Seef, 1 bedroom', 'BHD 220'] },
  { name: 'Flat 12', box: 'inset-x-0 top-[100px] h-[140px] bg-brand-600 text-white shadow-[0_10px_24px_rgba(27,34,48,0.18)]', rest: 'none', fan: 'translate(-10px, 34px) rotate(-3deg)', badge: 'paid', more: ['Juffair, Sara Ahmed', 'BHD 300'] },
]

function WalletArt() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [big, setBig] = useState(-1)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <div aria-hidden="true" className="relative mx-auto h-[250px] w-full max-w-[380px]"
      onMouseEnter={() => setOpen(true)} onMouseLeave={() => { clearTimeout(timer.current); setOpen(false); setBig(-1) }}>
      {ART.map((c, i) => {
        const isBig = big === i
        return (
          <div key={c.name}
            onMouseEnter={() => { clearTimeout(timer.current); timer.current = setTimeout(() => setBig(i), 600) }}
            onMouseLeave={() => { clearTimeout(timer.current); setBig(-1) }}
            style={{ transform: isBig ? 'translateY(-10px) scale(1.08)' : open ? c.fan : c.rest, zIndex: isBig ? 10 : i + 1, opacity: big >= 0 && !isBig ? 0.5 : 1 }}
            className={`absolute flex flex-col rounded-[20px] px-5 py-3.5 transition-[transform,opacity] duration-[1400ms] ease-[cubic-bezier(.2,.9,.25,1.1)] motion-reduce:transition-none ${c.box} ${isBig ? 'h-auto shadow-[0_18px_34px_rgba(27,34,48,0.25)]' : ''}`}>
            <span className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-2"><span className={`tag-ring ${i === 0 ? 'text-brand-600' : ''}`} />{c.name}</span>
              {c.badge && <span className={`rounded-full px-2.5 py-0.5 text-xs ${c.badge === 'paid' ? 'bg-ok-bg text-ok-fg' : 'bg-warn-bg text-warn-fg'}`}>{t(`status.${c.badge}`)}</span>}
            </span>
            {i === 2 && !isBig && <span className="mt-auto text-3xl font-bold">BHD 300</span>}
            <span className={`grid transition-[grid-template-rows,opacity] duration-700 motion-reduce:transition-none ${isBig ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
              <span className="overflow-hidden">
                <span className="mt-3 block text-sm opacity-80">{c.more[0]}</span>
                <span className="mt-1 block text-2xl font-bold">{c.more[1]}<span className="text-sm font-semibold opacity-80"> {t('landing.perMonth')}</span></span>
              </span>
            </span>
          </div>
        )
      })}
    </div>
  )
}
