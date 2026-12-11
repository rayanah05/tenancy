import { Navigate, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LoadState, StatusBadge } from '../../components/ui'
import { PlaceShell } from '../../components/Place'
import { tenantLease as sample } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { getRent } from '../../lib/rent'
import { fmtDate, fmtPeriod, myLeases } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'

// Every tenant feature for the lease lives in this one card
export default function LeaseLayout() {
  const { t, i18n } = useTranslation()
  const base = '/tenant/lease'
  const { data, error, loading } = useLoad(myLeases)
  const activeId = data?.active?.id
  // The next payment for the header card (live only)
  const rent = useLoad(() => (apiEnabled && activeId ? getRent(activeId) : null), [activeId])
  if (apiEnabled && !data) return <LoadState loading={loading} error={error} />
  if (apiEnabled && !data.active) return <Navigate to="/tenant" replace />
  const a = data?.active
  const l = a
    ? { id: a.id, property: a.property.name, area: a.property.address, landlord: a.landlordName, landlordPhone: a.landlordPhone, bank: a.landlordBank, rent: a.rent, dueDay: a.dueDay, period: fmtPeriod(a.start, a.end, i18n.language), hasContract: Boolean(a.contract) }
    : { ...sample, period: 'Jan – Dec 2026' }
  // Live: the real next due date, or "Nothing due"; a dash while it loads. Prototype: the sample date.
  const next = !apiEnabled ? sample.nextDue
    : !rent.data ? '—'
      : rent.data.nextDue ? fmtDate(rent.data.nextDue, i18n.language) : t('place.nothingDue')
  const facts = [
    { label: t('tenant.landlord'), value: l.landlord },
    { label: t('property.monthlyRent'), value: t('common.bhd', { amount: l.rent }) },
    { label: t('place.nextDue'), value: next },
    { label: t('property.leasePeriod'), value: l.period },
  ]
  return (
    <PlaceShell title={l.property} sub={l.area}
      badge={<StatusBadge status="active" />} facts={facts} menuLabel={t('nav.myLease')}
      items={[
        { to: base, end: true, icon: 'home', label: t('property.overview') },
        { to: `${base}/pay`, icon: 'cash', label: t('tenant.payRent') },
        { to: `${base}/history`, icon: 'file', label: t('tenant.history') },
        { to: `${base}/receipts`, icon: 'receipt', label: t('property.receipts') },
        { to: `${base}/requests`, icon: 'wrench', label: t('property.requests') },
      ]}>
      <Outlet context={{ lease: l }} />
    </PlaceShell>
  )
}