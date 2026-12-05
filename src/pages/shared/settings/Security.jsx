import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { api, apiEnabled } from '../../../lib/api'
import { useApp } from '../../../context/AppContext'
import { ConfirmDialog } from '../../../components/ui'
import { DeleteDialog, Row, Section, SubPage } from './parts'

// Settings → Security: password, other devices, last login, and deleting the account
export default function Security() {
  const { t, i18n } = useTranslation()
  const { user, signIn, notify } = useApp()
  const [asking, setAsking] = useState(null)
  const logoutOthers = async () => {
    try {
      if (apiEnabled) signIn(await api('/api/me/logout-others', { method: 'POST' }))
      notify(t('settings.othersDone'))
    } catch (err) { notify(err.message) }
  }
  const lastLogin = user.lastLoginAt
    ? `${new Date(user.lastLoginAt).toLocaleString(i18n.language === 'ar' ? 'ar-BH' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${user.lastLoginAgent ? `${t('common.sep')}${user.lastLoginAgent}` : ''}`
    : t('settings.notYet')
  return (
    <SubPage icon="shield" title={t('settings.security')} sub={t('settings.securitySub')}>
      <Section>
        <Row icon="lock" title={t('settings.password')} sub={t('settings.passwordWhere')} to="/settings/profile#password" />
        <Row icon="clock" title={t('settings.lastLogin')} sub={lastLogin} />
        <Row icon="shield" title={t('settings.others')} sub={t('settings.othersSub')}>
          <button type="button" onClick={() => setAsking('others')} className="min-h-[40px] shrink-0 rounded-lg px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">{t('settings.othersBtn')}</button>
        </Row>
      </Section>
      <Section title={t('settings.danger')} danger>
        <Row icon="trash" tint="bg-bad-bg text-bad-fg" title={t('settings.delete')} sub={t('settings.deleteSub')}>
          <button type="button" onClick={() => setAsking('delete')} className="min-h-[40px] shrink-0 rounded-lg px-2 text-sm font-semibold text-bad-fg hover:bg-bad-bg">{t('settings.deleteBtn')}</button>
        </Row>
      </Section>
      <p className="text-sm text-ink-muted"><Link to="/help" className="font-semibold text-brand-700 hover:underline">{t('settings.faq')}</Link></p>
      <ConfirmDialog open={asking === 'others'} title={t('settings.othersTitle')} text={t('settings.othersText')} confirmLabel={t('settings.othersBtn')} cancelLabel={t('common.cancel')} onConfirm={logoutOthers} onClose={() => setAsking(null)} />
      <DeleteDialog open={asking === 'delete'} onClose={() => setAsking(null)} />
    </SubPage>
  )
}
