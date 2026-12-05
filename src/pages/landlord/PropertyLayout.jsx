import { Navigate, Outlet, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LoadState, StatusBadge } from '../../components/ui'
import { PlaceShell } from '../../components/Place'
import { getProperty } from '../../lib/landlord'
import { useLoad } from '../../lib/useLoad'

// Every landlord feature for one property lives in this one card
export default function PropertyLayout() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const { data: p, error, loading, reload } = useLoad(() => getProperty(id), [id])
  if (loading && !p) return <LoadState loading />
  if (error) return <LoadState error={error} />
  if (!p) return <Navigate to="/landlord/properties" replace />
  const base = `/landlord/properties/${id}`
  const dash = '—'
  const facts = [
    { label: t('property.tenant'), value: p.tenant || p.tenantEmail || t('landlord.noTenant') },
    { label: t('property.monthlyRent'), value: p.rent != null ? t('common.bhd', { amount: p.rent }) : dash },
    { label: t('place.due'), value: p.dueDay ? t('place.day', { day: p.dueDay }) : dash },
    { label: t('place.ends'), value: p.end ? new Date(p.end).toLocaleDateString(i18n.language === 'ar' ? 'ar-BH' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : dash },
  ]
  return (
    <PlaceShell title={p.name}
      sub={<>{p.area}<br />{t(`landlord.${p.type}`)}{t('common.sep')}{t('landlord.bedroomCount', { count: p.bedrooms })}</>}
      badge={<StatusBadge status={p.status} />} facts={facts} menuLabel={t('property.tabs')}
      items={[
        { to: base, end: true, icon: 'home', label: t('property.overview') },
        { to: `${base}/leases`, icon: 'key', label: t('property.leases') },
        { to: `${base}/rent`, icon: 'cash', label: t('property.rent') },
        { to: `${base}/receipts`, icon: 'receipt', label: t('property.receipts') },
        { to: `${base}/requests`, icon: 'wrench', label: t('property.requests') },
      ]}>
      <Outlet context={{ property: p, base, reload }} />
    </PlaceShell>
  )
}
