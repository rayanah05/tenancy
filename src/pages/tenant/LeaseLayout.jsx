import { Navigate, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { KeyTag, LoadState, StatusBadge, Tabs } from '../../components/ui'
import { tenantLease as sample } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { fmtPeriod, myLeases } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'

// Every tenant feature for the lease lives under these tabs
export default function LeaseLayout() {
  const { t } = useTranslation()
  const base = '/tenant/lease'
  const { data, error, loading } = useLoad(myLeases)
  if (apiEnabled && !data) return <LoadState loading={loading} error={error} />
  if (apiEnabled && !data.active) return <Navigate to="/tenant" replace />
  const a = data?.active
  const l = a
    ? { id: a.id, property: a.property.name, area: a.property.address, landlord: a.landlordName, rent: a.rent, dueDay: a.dueDay, period: fmtPeriod(a.start, a.end) }
    : { ...sample, period: 'Jan – Dec 2026' }
  return (
    <>
      <div className="mb-4 max-w-xl"><KeyTag title={l.property} sub={`${l.area} · ${t('tenant.landlord')}: ${l.landlord}`} badge={<StatusBadge status="active" />} /></div>
      <Tabs label={t('nav.myLease')} items={[
        { to: base, end: true, label: t('property.overview') },
        { to: `${base}/pay`, label: t('tenant.payRent') },
        { to: `${base}/history`, label: t('tenant.history') },
        { to: `${base}/receipts`, label: t('property.receipts') },
        { to: `${base}/requests`, label: t('property.requests') },
      ]} />
      <div className="pt-6"><Outlet context={{ lease: l }} /></div>
    </>
  )
}
