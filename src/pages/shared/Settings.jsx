import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import { Avatar, ConfirmDialog, Icon } from '../../components/ui'
import { Row, Section, formatIban } from './settings/parts'

// Settings home: a short menu. Each row opens its own page with the details inside.
export default function Settings() {
  const { t } = useTranslation()
  const { user, signOut } = useApp()
  const navigate = useNavigate()
  const [asking, setAsking] = useState(false)
  const logout = async () => { await signOut(); navigate('/', { replace: true }) }
  const on = t('settings.on'), off = t('settings.off')
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="h-page">{t('settings.title')}</h1>
      <p className="muted mt-1">{t('settings.oneSettings')}</p>

      <Link to="/settings/profile" className="card lift group mt-6 flex items-center gap-4">
        <Avatar user={user} size={64} />
        <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold">{user.name}</span><span className="block truncate text-sm text-ink-muted">{user.email}</span><span className="block text-xs text-ink-muted">{t('settings.profileHint')}</span></span>
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-700">{t('settings.editProfile')}<span className="nudge"><Icon name="chevron" flip className="h-4 w-4" /></span></span>
      </Link>

      <div className="mt-5 space-y-5">
        <Section>
          <Row icon="bell" title={t('settings.reminders')} sub={`${t('settings.emailShort')}: ${user.reminders !== false ? on : off}${t('common.sep')}WhatsApp: ${user.whatsappReminders ? on : off}${t('common.sep')}${t('settings.daysBefore', { count: user.remindDays || 3 })}`} to="/settings/reminders" />
          <Row icon="home" title={t('settings.preferences')} sub={`${t('settings.startAs')}: ${t(`nav.${user.startMode || 'landlord'}`)}`} to="/settings/preferences" />
          <Row icon="bank" title={t('settings.gettingPaid')} sub={user.bankIban ? formatIban(user.bankIban) : t('settings.bankSub')} to="/settings/payment" />
          <Row icon="shield" title={t('settings.security')} sub={t('settings.securitySub')} to="/settings/security" />
        </Section>
        <Section>
          <Row icon="help" title={t('settings.faq')} sub={t('settings.faqSub')} to="/help" />
          <Row icon="info" title={t('settings.about')} sub={t('settings.aboutSub')} to="/settings/about" />
        </Section>
      </div>

      <button type="button" onClick={() => setAsking(true)} className="press mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-ink-field bg-white text-sm font-semibold text-bad-fg hover:bg-bad-bg">{t('nav.logout')}</button>
      <ConfirmDialog open={asking} title={t('confirm.logoutTitle')} text={t('confirm.logoutText')} confirmLabel={t('nav.logout')} cancelLabel={t('confirm.stay')} onConfirm={logout} onClose={() => setAsking(false)} />
    </div>
  )
}
