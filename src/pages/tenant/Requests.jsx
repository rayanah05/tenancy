import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ButtonLink, EmptyState, Icon, List, ListRow, LoadState, StatusBadge } from '../../components/ui'
import { requests as sampleRequests } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { listRequests } from '../../lib/requests'
import { fmtDate } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'

export default function TenantRequests() {
  const { t, i18n } = useTranslation()
  const { lease } = useOutletContext()
  const live = useLoad(() => (apiEnabled ? listRequests(lease.id) : null), [lease.id])
  if (apiEnabled && !live.data) return <LoadState loading={live.loading} error={live.error} />
  const list = apiEnabled
    ? live.data.map((r) => ({ id: r.id, title: r.title, status: r.status, date: fmtDate(r.createdAt, i18n.language) }))
    : sampleRequests
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="muted">{t('requests.statusHelp')}</p>
        <ButtonLink to="/tenant/lease/requests/new"><Icon name="plus" className="h-4 w-4" />{t('requests.newRequest')}</ButtonLink>
      </div>
      {list.length ? (
        <List label={t('requests.title')}>
          {list.map((r) => <ListRow key={r.id} to={`/tenant/lease/requests/${r.id}`} icon="wrench" title={r.title} subtitle={r.date} trailing={<StatusBadge status={r.status} />} />)}
        </List>
      ) : <EmptyState icon="wrench" title={t('requests.title')} text={t('requests.empty')} />}
    </>
  )
}