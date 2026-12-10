import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { EmptyState, FilterChips, List, ListRow, LoadState, StatusBadge } from '../../components/ui'
import { requests as sampleRequests } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { listRequests } from '../../lib/requests'
import { fmtDate } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'

export default function PropertyRequests() {
  const { t, i18n } = useTranslation()
  const { property: p, base } = useOutletContext()
  const [filter, setFilter] = useState('all')
  const leaseId = p.lease?.id
  const live = useLoad(() => (apiEnabled && p.tenant && leaseId ? listRequests(leaseId) : null), [leaseId])
  if (!p.tenant) return <EmptyState icon="wrench" title={t('requests.title')} text={t('landlord.noTenant')} />
  if (apiEnabled && !live.data) return <LoadState loading={live.loading} error={live.error} />
  const all = apiEnabled
    ? live.data.map((r) => ({ id: r.id, title: r.title, status: r.status, by: p.tenant, date: fmtDate(r.createdAt, i18n.language) }))
    : sampleRequests
  const list = all.filter((r) => filter === 'all' || (filter === 'open' ? r.status !== 'fixed' : r.status === 'fixed'))
  return (
    <>
      <FilterChips label={t('requests.title')} value={filter} onChange={setFilter}
        options={[{ value: 'all', label: t('common.all') }, { value: 'open', label: t('common.open') }, { value: 'fixed', label: t('status.fixed') }]} />
      <p className="muted mt-3">{t('requests.statusHelp')}</p>
      <div className="mt-4">
        {list.length ? (
          <List label={t('requests.title')}>
            {list.map((r) => <ListRow key={r.id} to={`${base}/requests/${r.id}`} icon="wrench" title={r.title} subtitle={`${r.by}${t('common.sep')}${r.date}`} trailing={<StatusBadge status={r.status} />} />)}
          </List>
        ) : <EmptyState icon="wrench" title={t('requests.title')} text={t('requests.empty')} />}
      </div>
    </>
  )
}