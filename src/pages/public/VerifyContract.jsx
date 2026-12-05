import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, LoadState } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/useLoad'
import AuthCard from './AuthCard'

const day = (d, lang) => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-BH' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

// Opened from the QR code on a printed contract. No login needed.
export default function VerifyContract() {
  const { t, i18n } = useTranslation()
  const { leaseId, hash } = useParams()
  const { data, error, loading } = useLoad(() => api(`/api/verify/${leaseId}/${hash}`), [leaseId, hash])
  if (!data) return <LoadState loading={loading} error={error} />
  const lang = i18n.language
  return (
    <AuthCard title={data.valid ? t('verify.okTitle') : t('verify.badTitle')} sub={data.valid ? t('verify.okText') : t('verify.badText')}>
      <div className={`mb-4 flex items-center gap-2 rounded-xl px-3 py-2.5 font-semibold ${data.valid ? 'bg-ok-bg text-ok-fg' : 'bg-bad-bg text-bad-fg'}`}>
        <Icon name={data.valid ? 'check' : 'alert'} className="h-5 w-5" />{data.valid ? t('verify.okBadge') : t('verify.badBadge')}
      </div>
      {data.valid && (
        <dl className="space-y-2 text-sm">
          {[[t('verify.property'), data.propertyName], [t('contract.pLandlord'), data.landlordName], [t('contract.pTenant'), data.tenantName],
            [t('verify.period'), `${day(data.start, lang)} – ${day(data.end, lang)}`],
            [t('verify.signed'), `${day(data.landlordSignedAt, lang)}${t('common.sep')}${day(data.tenantSignedAt, lang)}`]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-ink-line pb-2"><dt className="text-ink-muted">{k}</dt><dd dir="auto" className="text-end font-semibold">{v}</dd></div>
          ))}
        </dl>
      )}
    </AuthCard>
  )
}
