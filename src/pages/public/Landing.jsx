import { useTranslation } from 'react-i18next'
import { ButtonLink, Icon } from '../../components/ui'
import { HangingTag } from '../../components/Brand'

export default function Landing() {
  const { t } = useTranslation()
  const features = [['rent', 'receipt', 'f1t', 'f1'], ['receipts', 'download', 'f2t', 'f2'], ['repairs', 'wrench', 'f3t', 'f3']]
  return (
    <>
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
        {/* The logo hangs on a key tag: above the title on phones, beside it on wide screens */}
        <HangingTag long className="-mt-6 mb-[-8px] min-h-[330px] lg:order-2 lg:-mt-[112px] lg:mb-0 lg:min-h-[480px]" />
        <div className="lg:order-1">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t('landing.title')}</h1>
          <p className="mt-4 max-w-xl text-lg text-ink-muted">{t('landing.subtitle')}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink to="/register" className="sm:w-48">{t('landing.create')}</ButtonLink>
            <ButtonLink to="/login" variant="secondary" className="sm:w-48">{t('landing.login')}</ButtonLink>
          </div>
          <p className="muted mt-4">{t('landing.oneAccount')}</p>
        </div>
        {/* Illustration: a fanned wallet of key tags. Hover to scatter them; rest on one to open it. */}
      </section>
      <section aria-labelledby="features" className="mt-10 lg:mt-16">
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
