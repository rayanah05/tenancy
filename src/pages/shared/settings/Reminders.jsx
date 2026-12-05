import { useTranslation } from 'react-i18next'
import { useApp } from '../../../context/AppContext'
import { Row, Section, SubPage, Toggle, useSaveSetting } from './parts'

// Settings → Reminders
export default function Reminders() {
  const { t } = useTranslation()
  const { user } = useApp()
  const save = useSaveSetting()
  return (
    <SubPage icon="bell" title={t('settings.reminders')} sub={t('settings.remindersIntro')}>
      <Section>
        <Row icon="mail" title={t('settings.emailRem')} sub={t('settings.emailRemSub')}>
          <Toggle label={t('settings.emailRem')} on={user.reminders !== false} onChange={(v) => save({ reminders: v })} />
        </Row>
        <Row icon="whatsapp" tint="bg-ok-bg text-ok-fg" title={t('settings.waRem')} sub={t('settings.waRemSub')}>
          <Toggle label={t('settings.waRem')} on={Boolean(user.whatsappReminders)} onChange={(v) => save({ whatsappReminders: v })} />
        </Row>
      </Section>
      <Section title={t('settings.remindMe')}>
        <div role="radiogroup" aria-label={t('settings.remindMe')} className="grid grid-cols-3 gap-2 px-4 pb-4">
          {[1, 3, 7].map((d) => {
            const chosen = (user.remindDays || 3) === d
            return (
              <button key={d} type="button" role="radio" aria-checked={chosen} onClick={() => save({ remindDays: d })}
                className={`press min-h-[56px] rounded-xl border-2 text-sm font-semibold transition-colors ${chosen ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-ink-line bg-white hover:border-brand-300'}`}>
                {t('settings.daysBefore', { count: d })}
              </button>
            )
          })}
        </div>
      </Section>
    </SubPage>
  )
}
