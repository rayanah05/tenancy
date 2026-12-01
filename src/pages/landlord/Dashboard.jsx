import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import { RoleSwitch } from '../../components/Layout'
import { ButtonLink, EmptyState, Icon, List, ListRow, LoadState, StatusBadge } from '../../components/ui'
import { apiEnabled } from '../../lib/api'
import { landlordSummary, listProperties } from '../../lib/landlord'
import { useLoad } from '../../lib/useLoad'
import { properties } from '../../data/mock'

// Key wallet: properties are stacked key tags. The one that needs you sits in front, open.
function LandlordHomeLive() {
  const { t } = useTranslation()
  const { user } = useApp()
  const { data, error, loading } = useLoad(() => Promise.all([listProperties(), landlordSummary()]))
  const add = <ButtonLink to="/landlord/properties/new"><Icon name="plus" className="h-4 w-4" />{t('landlord.addProperty')}</ButtonLink>
  if (!data) return <LoadState loading={loading} error={error} />
  const [properties, sum] = data
  const front = properties.find((p) => p.status === 'inviteSent') || properties.find((p) => p.lease) || properties[0]
  const back = properties.filter((p) => p !== front).reverse()
  const shades = ['bg-brand-200 text-ink', 'bg-brand-300 text-ink']
  const waiting = properties.filter((p) => p.status === 'inviteSent' || p.status === 'vacant')
  return (
    <>
      <RoleSwitch className="mb-5 lg:hidden" />
      <div className="mb-5">
        <h1 className="text-sm font-medium text-ink-muted">{t('landlord.hello', { name: user.first })}</h1>
        <p className="text-3xl font-bold">{t('landlord.activeLeasesValue', { count: sum.activeLeases })}</p>
        <p className="muted">{t('landlord.propertiesValue', { count: sum.properties })}</p>
      </div>
      {properties.length === 0 ? <EmptyState title={t('landlord.emptyTitle')} text={t('landlord.emptyText')} action={add} /> : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <section aria-labelledby="wallet">
            <h2 id="wallet" className="sr-only">{t('landlord.myProperties')}</h2>
            <ul className="flex flex-col">
              {back.map((p, i) => (
                <li key={p.id} className={i ? '-mt-[18px]' : ''}>
                  <Link to={`/landlord/properties/${p.id}`} className={`flex min-h-[62px] items-start justify-between gap-3 rounded-t-[20px] px-[18px] pb-6 pt-3 ${shades[i % 2]}`}>
                    <span className="flex items-center gap-2 font-bold"><span className="tag-ring" aria-hidden="true" />{p.name}</span>
                    <StatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
              <li className={back.length ? '-mt-[18px]' : ''}>
                <div className="tag shadow-[0_-4px_14px_rgba(27,34,48,0.15)]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-lg font-bold"><span className="tag-ring" aria-hidden="true" />{front.name}</span>
                    <StatusBadge status={front.status} />
                  </div>
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-brand-100">{t('property.tenant')}</dt><dd className="font-semibold">{front.tenant || front.tenantEmail || t('landlord.noTenant')}</dd></div>
                    {front.rent != null && <div className="flex justify-between gap-3"><dt className="text-brand-100">{t('property.monthlyRent')}</dt><dd className="font-semibold">{t('common.bhd', { amount: front.rent })}</dd></div>}
                  </dl>
                  <Link to={`/landlord/properties/${front.id}`} className="mt-4 inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-white px-3 text-sm font-bold text-brand-700 hover:bg-brand-50">{t('common.open')}</Link>
                </div>
              </li>
            </ul>
          </section>
          <div className="space-y-6">
            <section aria-labelledby="action">
              <h2 id="action" className="h-section mb-3">{t('landlord.needsAction')}</h2>
              {waiting.length === 0 ? <p className="muted">{t('landlord.allGood')}</p> : (
                <List>{waiting.map((p) => (
                  <ListRow key={p.id} to={`/landlord/properties/${p.id}/leases`} icon="key" title={p.name}
                    subtitle={p.status === 'vacant' ? t('landlord.vacantHint') : t('landlord.waitingFor', { email: p.tenantEmail })} trailing={<StatusBadge status={p.status} />} />
                ))}</List>
              )}
            </section>
            <div className="grid grid-cols-2 gap-3">
              <div className="card"><p className="muted">{t('landlord.pendingInvites')}</p><p className="mt-1 text-2xl font-bold">{sum.pendingInvites}</p></div>
              <div className="card"><p className="muted">{t('landlord.vacantCount')}</p><p className="mt-1 text-2xl font-bold">{sum.vacant}</p></div>
            </div>
            <ButtonLink to="/landlord/properties" variant="secondary" full><Icon name="building" className="h-4 w-4" />{t('landlord.myProperties')}</ButtonLink>
          </div>
        </div>
      )}
    </>
  )
}

export default function LandlordDashboard() {
  if (apiEnabled) return <LandlordHomeLive />
  return <LandlordHomeSample />
}

function LandlordHomeSample() {
  const { t } = useTranslation()
  const { user } = useApp()
  const front = properties.find((p) => p.status === 'pending') || properties[0]
  const back = properties.filter((p) => p.id !== front.id).reverse()
  const shades = ['bg-brand-200 text-ink', 'bg-brand-300 text-ink']
  return (
    <>
      <RoleSwitch className="mb-5 lg:hidden" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h1 className="text-sm font-medium text-ink-muted">{t('landlord.hello', { name: user.first })}</h1>
              <p className="text-3xl font-bold">{t('common.bhd', { amount: 600 })}</p>
              <p className="muted">{t('landlord.collected')}</p>
            </div>
          </div>

          <section aria-labelledby="wallet">
            <h2 id="wallet" className="sr-only">{t('landlord.myProperties')}</h2>
            <ul className="flex flex-col">
              {back.map((p, i) => (
                <li key={p.id} className={i ? '-mt-[18px]' : ''}>
                  <Link to={`/landlord/properties/${p.id}`} className={`flex min-h-[62px] items-start justify-between gap-3 rounded-t-[20px] px-[18px] pb-6 pt-3 ${shades[i % 2]}`}>
                    <span className="flex items-center gap-2 font-bold"><span className="tag-ring" aria-hidden="true" />{p.name}</span>
                    <StatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
              <li className="-mt-[18px]">
                <div className="tag shadow-[0_-4px_14px_rgba(27,34,48,0.15)]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-lg font-bold"><span className="tag-ring" aria-hidden="true" />{front.name}</span>
                    <StatusBadge status={front.status} />
                  </div>
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-brand-100">{t('property.tenant')}</dt><dd className="font-semibold">{front.tenant}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-brand-100">{t('property.thisMonth')}</dt><dd className="font-semibold">{t('common.bhd', { amount: front.rent })} · {t('status.proofUploaded')}</dd></div>
                  </dl>
                  <div className="mt-4 flex gap-2">
                    <Link to={`/landlord/properties/${front.id}/rent`} className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-white px-3 text-sm font-bold text-brand-700 hover:bg-brand-50">{t('landlord.proofToReview')}</Link>
                    <Link to={`/landlord/properties/${front.id}`} className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-brand-300 px-4 text-sm font-semibold text-white hover:bg-brand-700">{t('common.open')}</Link>
                  </div>
                </div>
              </li>
            </ul>
          </section>
        </div>

        <div className="space-y-6">
          <section aria-labelledby="action">
            <h2 id="action" className="h-section mb-3">{t('landlord.needsAction')}</h2>
            <List>
              <ListRow to="/landlord/properties/flat-12/requests/r1" icon="wrench" title={t('landlord.newRequest')} subtitle="Leaking kitchen tap · Flat 12" trailing={<StatusBadge status="new" />} />
              <ListRow to="/landlord/properties/flat-4/rent" icon="receipt" title={t('landlord.late')} subtitle="Ali Hasan · Flat 4" trailing={<StatusBadge status="late" />} />
            </List>
          </section>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/landlord/properties/flat-4/rent" className="card block hover:border-brand-300"><p className="muted">{t('landlord.late')}</p><p className="mt-1 text-2xl font-bold text-bad-fg">1</p></Link>
            <Link to="/landlord/properties/flat-12/requests" className="card block hover:border-brand-300"><p className="muted">{t('landlord.openRequests')}</p><p className="mt-1 text-2xl font-bold">2</p></Link>
          </div>
          <ButtonLink to="/landlord/properties" variant="secondary" full><Icon name="building" className="h-4 w-4" />{t('landlord.myProperties')}</ButtonLink>
        </div>
      </div>
    </>
  )
}
