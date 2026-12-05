import { Navigate, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LoadState, StatusBadge } from '../../components/ui'
import { PlaceShell } from '../../components/Place'
import { tenantLease as sample } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { fmtPeriod, myLeases } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'

// Every tenant feature for the lease lives in this one card
export default function LeaseLayout() {
  const { t } = useTranslation()
  const base = '/tenant/lease'
  const { data, error, loading } = useLoad(myLeases)
  if (apiEnabled && !data) return <LoadState loading={loading} error={error} />
  if (apiEnabled && !data.active) return <Navigate to="/tenant" replace />
  const a = data?.active
  const l = a
    ? { id: a.id, property: a.property.name, area: a.property.address, landlord: a.landlordName, landlordPhone: a.landlordPhone, bank: a.landlordBank, rent: a.rent, dueDay: a.dueDay, period: fmtPeriod(a.start, a.end), hasContract: Boolean(a.contract) }
    : { ...sample, period: 'Jan – Dec 2026' }
  const facts = [
    { label: t('tenant.landlord'), value: l.landlord },
    { label: t('property.monthlyRent'), value: t('common.bhd', { amount: l.rent }) },
    { label: t('place.due'), value: t('place.day', { day: l.dueDay }) },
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
