import { useTranslation } from 'react-i18next'

const QUESTIONS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6']

// Help and FAQ (About Tenancy has its own page under Settings)
export default function Help() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="h-page">{t('help.title')}</h1>
      <p className="muted mt-1">{t('help.sub')}</p>
      <div className="mt-6 space-y-3">
        {QUESTIONS.map((q) => (
          <details key={q} className="group rounded-2xl border border-ink-line bg-white px-4 py-3 open:shadow-sm">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-semibold">
              {t(`help.${q}`)}
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 transition-transform duration-300 group-open:rotate-45">+</span>
            </summary>
            <p className="pb-2 pt-1 leading-relaxed text-ink-muted">{t(`help.${q}a`)}</p>
          </details>
        ))}
      </div>
    </div>
  )
}
