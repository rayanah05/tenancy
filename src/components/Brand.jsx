import { useTranslation } from 'react-i18next'

// The house from the wordmark; the door takes the colour behind it
export function House({ className, color = '#2C4F9E', door = '#fff' }) {
  return (
    <svg viewBox="0 0 44 40" aria-hidden="true" focusable="false" className={className}>
      <path d="M3 40V18L22 2l19 16v22z" fill={color} />
      <rect x="17" y="24" width="10" height="16" rx="2" fill={door} />
    </svg>
  )
}

// The logo on a hanging key tag: it drops in and sways, and its two keys (landlord, tenant) swing in and meet under the ring
export function HangingTag({ className = '', long = false }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  return (
    <div className={`relative flex justify-center ${className}`} aria-hidden="true">
      {/* long: on wide screens the string runs up from the top edge of the page instead of ending at a pin */}
      <span className={`absolute start-1/2 top-0 w-0.5 -translate-x-1/2 bg-brand-200 rtl:translate-x-1/2 ${long ? 'h-14 lg:h-[152px]' : 'h-14'}`} />
      <span className={`absolute start-1/2 -top-1.5 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-brand-300 rtl:translate-x-1/2 ${long ? 'lg:hidden' : ''}`} />
      <div className={`about-tag self-start ${long ? 'mt-14 lg:mt-[152px]' : 'mt-14'}`}>
        <div dir="ltr" className="relative w-[230px] rounded-[32px_32px_42px_42px] bg-gradient-to-b from-brand-500 to-brand-700 px-5 pb-7 pt-14 text-center text-white shadow-[0_26px_44px_-20px_rgba(27,50,101,0.65)]">
          <span className="absolute left-1/2 top-[18px] h-6 w-6 -translate-x-1/2 rounded-full bg-white shadow-[inset_0_2px_5px_rgba(0,0,0,0.3)]" />
          <svg viewBox="0 0 64 70" className="about-keys mx-auto block h-32 w-28">
            <g fill="#fff">
              <circle cx="32" cy="12" r="7" fill="none" stroke="#fff" strokeWidth="4" />
              <rect className="key-l" x="12" y="18" width="24" height="40" rx="9" />
              <rect className="key-r" x="28" y="18" width="24" height="40" rx="9" />
            </g>
          </svg>
          <span className="mt-1 inline-flex items-baseline font-logo text-[40px] font-bold leading-none tracking-[-0.02em]">
            Ten<House className="mx-[0.02em] h-[0.6em] w-[0.66em]" color="#fff" door="#2C4F9E" />ncy
          </span>
          <span className={`mt-3 block text-brand-100 ${ar ? 'text-sm' : 'text-[11px] tracking-[0.28em]'}`}>{t('about.place')}</span>
        </div>
      </div>
    </div>
  )
}

// How it works: one line from step 1 that darkens as it goes and ends at the house
export function HowItWorks({ id = 'how' }) {
  const { t } = useTranslation()
  return (
    <section aria-labelledby={id} className="card">
      <h2 id={id} className="text-xs font-bold uppercase tracking-[0.15em] text-ink-muted">{t('about.how')}</h2>
      <div className="relative mt-6">
        <span aria-hidden="true" className="absolute start-7 top-7 hidden h-1 w-[calc(100%-4rem)] rounded bg-gradient-to-r from-brand-100 to-brand-600 rtl:bg-gradient-to-l sm:block" />
        <span aria-hidden="true" className="absolute bottom-16 start-[26px] top-7 w-1 rounded bg-gradient-to-b from-brand-100 to-brand-600 sm:hidden" />
        <ol className="relative grid gap-6 sm:grid-cols-[repeat(4,minmax(0,1fr))_3.5rem] sm:gap-0">
          {[1, 2, 3, 4].map((n) => (
            <li key={n} className="flex gap-4 sm:block sm:pe-5">
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 border-brand-600 font-logo text-xl font-bold ${n === 4 ? 'bg-brand-600 text-white' : 'bg-white text-brand-600'}`}>{n}</span>
              <div className="sm:mt-4">
                <p className="font-semibold">{t(`about.s${n}`)}</p>
                <p className="muted mt-1 text-sm">{t(`about.s${n}d`)}</p>
              </div>
            </li>
          ))}
          <li aria-hidden="true" className="flex sm:block">
            <House className="ms-1 h-12 w-14 sm:ms-0 sm:h-14" />
          </li>
        </ol>
      </div>
    </section>
  )
}
