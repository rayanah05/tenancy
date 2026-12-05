import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import { RoleSwitch } from '../../components/Layout'
import { ButtonLink, EmptyState, Icon, List, ListRow, LoadState, StatusBadge, Greeting } from '../../components/ui'
import { apiEnabled } from '../../lib/api'
import { landlordSummary, listProperties } from '../../lib/landlord'
import { useLoad } from '../../lib/useLoad'
import { WalletFan } from '../../components/Wallet'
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
  const endingAsks = properties.filter((p) => p.lease?.ending?.status === 'requested' && p.lease.ending.awaiting === 'landlord')
  const waiting = properties.filter((p) => p.status === 'inviteSent' || p.status === 'vacant')
  return (
    <>
      <RoleSwitch className="mb-5 lg:hidden" />
      <Greeting name={user.first}>
        <b className="font-semibold text-ink">{t('landlord.activeLeasesValue', { count: sum.activeLeases })}</b> {t('landlord.propertiesValue', { count: sum.properties })}
      </Greeting>
      {properties.length === 0 ? <EmptyState title={t('landlord.emptyTitle')} text={t('landlord.emptyText')} action={add} /> : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <section aria-labelledby="wallet">
            <h2 id="wallet" className="sr-only">{t('landlord.myProperties')}</h2>
            <WalletFan properties={[...back, front]} label={t('landlord.myProperties')} />
          </section>
          <div className="space-y-6">
            <section aria-labelledby="action">
              <h2 id="action" className="h-section mb-3">{t('landlord.needsAction')}</h2>
              {waiting.length + endingAsks.length === 0 ? <p className="muted">{t('landlord.allGood')}</p> : (
                <List>{endingAsks.map((p) => (
                  <ListRow key={`end-${p.id}`} to={`/contract/${p.lease.id}`} icon="alert" title={p.name}
                    subtitle={`${p.tenant}${t('common.sep')}${t('ending.dashLandlord')}`} trailing={<StatusBadge status="new" />} />
                ))}{waiting.map((p) => (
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
  return (
    <>
      <RoleSwitch className="mb-5 lg:hidden" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <Greeting name={user.first}>
            <b className="font-semibold text-ink">{t('common.bhd', { amount: 600 })}</b> {t('landlord.collected')}
          </Greeting>

          <section aria-labelledby="wallet">
            <h2 id="wallet" className="sr-only">{t('landlord.myProperties')}</h2>
            <WalletFan properties={[...back, front]} label={t('landlord.myProperties')} />
            <ButtonLink to={`/landlord/properties/${front.id}/rent`} full className="mt-4">{t('landlord.proofToReview')}: {front.name}</ButtonLink>
          </section>
        </div>

        <div className="space-y-6">
          <section aria-labelledby="action">
            <h2 id="action" className="h-section mb-3">{t('landlord.needsAction')}</h2>
            <List>
              <ListRow to="/landlord/properties/flat-12/requests/r1" icon="wrench" title={t('landlord.newRequest')} subtitle="Leaking kitchen tap, Flat 12" trailing={<StatusBadge status="new" />} />
              <ListRow to="/landlord/properties/flat-4/rent" icon="receipt" title={t('landlord.late')} subtitle="Ali Hasan, Flat 4" trailing={<StatusBadge status="late" />} />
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
