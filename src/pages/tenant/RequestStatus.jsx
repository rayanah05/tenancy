import { Navigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Card, LoadState, StatusBadge, Steps } from '../../components/ui'
import { PrivatePhoto } from '../../components/PrivatePhoto'
import { PhotoPlaceholder } from '../landlord/PropertyOverview'
import { findRequest } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { getRequest, photoPath, toRequest } from '../../lib/requests'
import { useLoad } from '../../lib/useLoad'

const ORDER = ['submitted', 'accepted', 'inProgress', 'fixed']

export default function RequestStatus() {
  const { t, i18n } = useTranslation()
  const { reqId } = useParams()
  const live = useLoad(() => (apiEnabled ? getRequest(reqId) : null), [reqId])
  const sample = apiEnabled ? null : findRequest(reqId)
  if (apiEnabled && !live.data) return <LoadState loading={live.loading} error={live.error} />
  if (!apiEnabled && !sample) return <Navigate to="/tenant/lease/requests" replace />
  const r = apiEnabled ? toRequest(live.data.request, i18n.language) : sample
  const current = r.status === 'new' ? 0 : ORDER.indexOf(r.status)
  // Live: the date each step happened. Prototype: the request's date for every step reached.
  const dateOf = (i) => (i > current ? '' : apiEnabled ? r.stepDates[i] : r.date)
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold">{r.title}</h2><StatusBadge status={r.status} /></div>
        <h3 className="text-sm font-semibold">{t('requests.progress')}</h3>
        <Steps label={t('requests.progress')} current={r.status === 'fixed' ? 4 : current}
          steps={ORDER.map((s, i) => ({ label: t(`status.${s}`), date: dateOf(i) }))} />
      </Card>
      <div className="space-y-4">
        <Card>
          <h3 className="text-sm font-semibold">{t('requests.landlordReply')}</h3>
          <p className="mt-2 text-sm">{r.reply || <span className="text-ink-muted">{t('requests.noReply')}</span>}</p>
        </Card>
        {apiEnabled
          ? <PrivatePhoto path={photoPath(r.id)} alt={t('requests.photo')} className="h-44" />
          : <PhotoPlaceholder label={t('requests.photo')} className="h-44" />}
      </div>
    </div>
  )
}