import { useTranslation } from 'react-i18next'
import { useApp } from '../../../context/AppContext'
import { Icon } from '../../../components/ui'
import { Section, SubPage, useSaveSetting } from './parts'

// Settings → Preferences: which dashboard opens after logging in
export default function Preferences() {
  const { t } = useTranslation()
  const { user } = useApp()
  const save = useSaveSetting()
  const mode = user.startMode || 'landlord'
  return (
    <SubPage icon="home" title={t('settings.preferences')} sub={t('settings.startAsSub')}>
      <Section title={t('settings.startAs')}>
        <div role="radiogroup" aria-label={t('settings.startAs')} className="grid grid-cols-1 gap-3 px-4 pb-4 sm:grid-cols-2">
          {[['landlord', 'building'], ['tenant', 'key']].map(([m, icon]) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => save({ startMode: m })}
              className={`press lift flex items-center gap-3 rounded-2xl border-2 p-4 text-start ${mode === m ? 'border-brand-600 bg-brand-50' : 'border-ink-line bg-white hover:border-brand-300'}`}>
              <span className={`grid h-11 w-11 place-items-center rounded-xl ${mode === m ? 'bg-brand-600 text-white' : 'bg-ink-soft text-ink'}`}><Icon name={icon} /></span>
              <span><span className="block font-semibold">{t(`nav.${m}`)}</span><span className="block text-sm text-ink-muted">{t(`settings.start_${m}`)}</span></span>
            </button>
          ))}
        </div>
      </Section>
    </SubPage>
  )
}
