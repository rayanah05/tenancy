import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { EmptyState, FilterChips, List, ListRow, LoadState, Stat, StatusBadge } from '../../components/ui'
import { months as sampleMonths } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { getRent, monthLabel, toRow } from '../../lib/rent'
import { fmtDate } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'

// Badge for each month; proof waiting for the landlord shows as Pending
const badgeOf = (status) => (status === 'review' ? 'pending' : status)

// One list for both modes: { id, title, subtitle, status, onTime }
function useHistory(leaseId) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const live = useLoad(() => (apiEnabled && leaseId ? getRent(leaseId) : null), [leaseId])
  if (!apiEnabled) {
    return { rows: sampleMonths.map((m) => ({ id: m.id, title: m.label, subtitle: m.paidOn, status: m.status, onTime: m.status === 'paid' })) }
  }
  if (!live.data) return { loading: live.loading, error: live.error }
  // Months that have come due, newest first; months still to come are left out
  const rows = live.data.months.map(toRow).filter((m) => m.status !== 'upcoming').map((m) => ({
    id: m.id,
    title: monthLabel(m.month, lang),
    subtitle: m.paidOn ? t('rent.paidOn', { date: fmtDate(m.paidOn, lang) }) : t('rent.dueOn', { date: fmtDate(m.due, lang) }),
    status: badgeOf(m.status),
    onTime: m.status === 'paid' && !m.lateBy,
  }))
  return { rows, nextDue: live.data.nextDue }
}

export default function History() {
  const { t, i18n } = useTranslation()
  const { lease } = useOutletContext()
  const [filter, setFilter] = useState('all')
  const { rows, loading, error, nextDue } = useHistory(lease?.id)
  if (!rows) return <LoadState loading={loading} error={error} />
  if (rows.length === 0) {
    return <EmptyState icon="file" title={t('tenant.historyEmptyTitle')}
      text={nextDue ? t('tenant.historyEmptyNext', { date: fmtDate(nextDue, i18n.language) }) : t('tenant.historyEmptyText')} />
  }
  const paid = rows.filter((m) => m.status === 'paid')
  const list = rows.filter((m) => filter === 'all' || m.status === filter)
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <FilterChips label={t('rent.months')} value={filter} onChange={setFilter}
          options={[{ value: 'all', label: t('common.all') }, { value: 'paid', label: t('status.paid') }, { value: 'pending', label: t('status.pending') }, { value: 'late', label: t('status.late') }]} />
        <div className="mt-3"><List label={t('rent.months')}>{list.map((m) => <ListRow key={m.id} icon="receipt" title={m.title} subtitle={m.subtitle} trailing={<StatusBadge status={m.status} />} />)}</List></div>
      </div>
      {paid.length > 0 && (
        <div className="lg:col-span-2"><Stat label={t('tenant.onTime')} value={t('tenant.onTimeValue', { n: paid.filter((m) => m.onTime).length, total: paid.length })} /></div>
      )}
    </div>
  )
}
