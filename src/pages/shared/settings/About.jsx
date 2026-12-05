import { useTranslation } from 'react-i18next'
import { Icon, Wordmark } from '../../../components/ui'

const STEPS = [['home', 1], ['pen', 2], ['cash', 3], ['wrench', 4]]
const TEAM = [['RJ', 'Rayana Juman'], ['SA', 'Shahd Alharbi']]

// Settings → About Tenancy: blue banner with the brief, who made it, and how it works
export default function About() {
  const { t } = useTranslation()
  const facts = [
    ['tag', t('about.version'), '1.0', t('about.versionDate')],
    ['book', t('about.course'), 'COSC 484/484L', 'AUBH'],
    ['cap', t('about.instructor'), 'Dr. Husain Hameed', ''],
  ]
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">{t('about.title')}</h1>
      <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-r from-brand-700 via-brand-600 to-brand-500 px-7 py-8 text-white sm:px-9">
        <svg viewBox="0 0 44 40" aria-hidden="true" className="absolute -bottom-10 -end-8 h-56 w-60 opacity-[0.12]"><path d="M3 40V18L22 2l19 16v22z" fill="#fff" /></svg>
        <Wordmark light className="text-[38px]" />
        <p className="mt-4 max-w-2xl text-[26px] font-bold leading-snug">{t('about.tagline')}</p>
        <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-brand-100">{t('about.brief')}</p>
      </section>

      {/* Who made it first, then version, course and instructor on the same line */}
      <section aria-label={t('about.details')} className="card mt-5 flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-6">
        <div className="flex items-center gap-3 lg:border-e lg:border-ink-line lg:pe-6">
          <span className="flex" aria-hidden="true">
            {TEAM.map(([ini], i) => (
              <span key={ini} className={`grid h-12 w-12 place-items-center rounded-full border-[3px] border-white bg-gradient-to-br from-brand-500 to-brand-700 font-bold text-white ${i ? '-ms-3' : ''}`}>{ini}</span>
            ))}
          </span>
          <span><span className="block text-xs text-ink-muted">{t('about.madeBy')}</span><span className="block font-semibold">{TEAM.map(([, n]) => n).join(' & ')}</span></span>
        </div>
        <ul className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
          {facts.map(([icon, label, value, extra]) => (
            <li key={label} className="flex items-center gap-2.5">
              <Icon name={icon} className="h-5 w-5 shrink-0 text-brand-600" />
              <div><span className="block text-xs text-ink-muted">{label}</span><span className="block whitespace-nowrap font-semibold">{value}</span>{extra && <span className="block text-sm text-ink-muted">{extra}</span>}</div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how" className="card mt-5">
        <h2 id="how" className="text-xs font-bold uppercase tracking-[0.15em] text-ink-muted">{t('about.how')}</h2>
        <ol className="relative mt-5 grid grid-cols-1 gap-6 sm:grid-cols-4 sm:gap-3">
          <span aria-hidden="true" className="absolute inset-x-[12%] top-6 hidden h-0.5 bg-[#DCE4F1] sm:block" />
          {STEPS.map(([icon, n]) => (
            <li key={n} className="rise relative flex gap-3 sm:flex-col sm:items-center sm:text-center">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 text-white ring-[6px] ring-white"><Icon name={icon} /></span>
              <div><p className="font-semibold">{n}. {t(`about.s${n}`)}</p><p className="muted mx-auto max-w-[220px]">{t(`about.s${n}d`)}</p></div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
