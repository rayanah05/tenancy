import { useTranslation } from 'react-i18next'
import { HangingTag, HowItWorks } from '../../../components/Brand'

// Settings → About Tenancy: the logo on a hanging key tag, then the road from step 1 to the house
export default function About() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">{t('about.title')}</h1>
      <section className="card relative grid items-center gap-8 overflow-hidden !py-0 md:grid-cols-[300px_1fr] md:gap-12">
        <HangingTag className="h-full min-h-[360px]" />
        <div className="pb-10 md:py-10 md:pe-6">
          <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-brand-600">{t('about.title')}</p>
          <p className="mt-3 text-[28px] font-bold leading-tight sm:text-[34px]">{t('about.tagline')}</p>
          <p className="muted mt-4 text-base leading-relaxed">{t('about.brief')}</p>
        </div>
      </section>
      <div className="mt-5"><HowItWorks /></div>
    </div>
  )
}
