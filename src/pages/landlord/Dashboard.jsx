import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import { RoleSwitch } from '../../components/Layout'
import { ButtonLink, EmptyState, Icon, List, ListRow, LoadState, StatusBadge, Greeting } from '../../components/ui'
import { apiEnabled } from '../../lib/api'
import { landlordSummary, listProperties } from '../../lib/landlord'
import { monthLabel } from '../../lib/rent'
import { fmtDate } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'
import { WalletFan } from '../../components/Wallet'
import { properties } from '../../data/mock'

// A month that is not due yet shows as Due on the home screen
const badgeOf = (status) => (status === 'upcoming' ? 'due' : status)

// This month's rent: how much came in out of what is due, and who still owes it
function ThisMonth({ month }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const text = t('home.collectedOf', { collected: t('common.bhd', { amount: month.collected }), expected: t('common.bhd', { amount: month.expected }) })
  const pct = month.expected ? Math.round((month.collected / month.expected) * 100) : 0
  return (
    <section aria-labelledby="this-month" className="card space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="this-month" className="h-section">{t('home.thisMonth')}</h2>
        <span className="muted">{monthLabel(month.month, lang)}</span>
      </div>
      {month.expected === 0 ? <p className="muted">{t('home.noRent')}</p> : (
        <>
          <p className="text-lg font-bold">{text}</p>
          <div role="progressbar" aria-label={t('home.thisMonth')} aria-valuemin={0} aria-valuemax={month.expected} aria-valuenow={month.collected} aria-valuetext={text}
            className="h-2.5 overflow-hidden rounded-full bg-ink-soft">
            <div className="h-full rounded-full bg-ok-fg transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
          {month.unpaid.length === 0 ? <p className="text-sm font-semibold text-ok-fg">{t('home.allPaid')}</p> : (
            <List>{month.unpaid.map((u) => (
              <ListRow key={u.propertyId} to={u.link} icon="cash" title={u.property} trailing={<StatusBadge status={badgeOf(u.status)} />} />
            ))}</List>
          )}
        </>
      )}
    </section>
  )
}

// Key wallet: properties are stacked key tags. The one that needs you sits in front, open.
// Left: greeting, wallet and the quick numbers. Right: this month's rent, what needs you, leases ending soon.
function LandlordHomeLive() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { user } = useApp()
  const { data, error, loading } = useLoad(() => Promise.all([listProperties(), landlordSummary()]))
  const add = <ButtonLink to="/landlord/properties/new"><Icon name="plus" className="h-4 w-4" />{t('landlord.addProperty')}</ButtonLink>
  if (!data) return <LoadState loading={loading} error={error} />
  const [properties, sum] = data
  const month = sum.thisMonth || { month: new Date().toISOString().slice(0, 7), expected: 0, collected: 0, unpaid: [] }
  const actions = sum.actions || []
  const endingSoon = sum.endingSoon || []
  const proof = actions.find((a) => a.kind === 'proof')
  const front = properties.find((p) => p.id === proof?.propertyId) || properties.find((p) => p.status === 'inviteSent') || properties.find((p) => p.lease) || properties[0]
  const back = properties.filter((p) => p !== front).reverse()
  const endingAsks = properties.filter((p) => p.lease?.ending?.status === 'requested' && p.lease.ending.awaiting === 'landlord')
  const waiting = properties.filter((p) => p.status === 'inviteSent' || p.status === 'vacant')
  // How each kind of action from the server is shown
  const LOOK = {
    proof: { icon: 'receipt', title: t('landlord.proofToReview'), badge: 'proofUploaded' },
    late: { icon: 'alert', title: t('landlord.late'), badge: 'late' },
    request: { icon: 'wrench', title: t('landlord.newRequest'), badge: 'new' },
  }
  const subOf = (a) => (a.kind === 'request' ? `${a.title}${t('common.sep')}${a.property}` : `${a.property}${t('common.sep')}${monthLabel(a.month, lang)}`)
  const nothing = actions.length + endingAsks.length + waiting.length === 0
  const stats = [
    [t('landlord.late'), sum.lateMonths || 0, true],
    [t('landlord.openRequests'), sum.openRequests || 0],
    [t('landlord.pendingInvites'), sum.pendingInvites || 0],
    [t('landlord.vacantCount'), sum.vacant || 0],
  ]
  return (
    <>
      <RoleSwitch className="mb-5 lg:hidden" />
      {properties.length === 0 ? (
        <>
          <Greeting name={user.first}>{t('landlord.propertiesValue', { count: 0 })}</Greeting>
          <EmptyState title={t('landlord.emptyTitle')} text={t('landlord.emptyText')} action={add} />
        </>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="space-y-5">
            <div>
              <Greeting name={user.first}>
                <b className="font-semibold text-ink">{t('common.bhd', { amount: month.collected })}</b> {t('landlord.collected')}{t('common.sep')}{t('landlord.activeLeasesValue', { count: sum.activeLeases })}
              </Greeting>
              <section aria-labelledby="wallet">
                <h2 id="wallet" className="sr-only">{t('landlord.myProperties')}</h2>
                <WalletFan properties={[...back, front]} label={t('landlord.myProperties')} />
                {proof && <ButtonLink to={proof.link} full className="mt-4">{t('landlord.proofToReview')}: {proof.property}</ButtonLink>}
              </section>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {stats.map(([label, n, warn]) => (
                <div key={label} className="card"><p className="muted">{label}</p><p className={`mt-1 text-2xl font-bold ${warn && n > 0 ? 'text-bad-fg' : ''}`}>{n}</p></div>
              ))}
            </div>
            <ButtonLink to="/landlord/properties" variant="secondary" full><Icon name="building" className="h-4 w-4" />{t('landlord.myProperties')}</ButtonLink>
          </div>
          <div className="space-y-6">
            <ThisMonth month={month} />
            <section aria-labelledby="action">
              <h2 id="action" className="h-section mb-3">{t('landlord.needsAction')}</h2>
              {nothing ? <p className="muted">{t('landlord.allGood')}</p> : (
                <List>
                  {actions.map((a, i) => (
                    <ListRow key={`${a.kind}-${i}`} to={a.link} icon={LOOK[a.kind].icon} title={LOOK[a.kind].title} subtitle={subOf(a)} trailing={<StatusBadge status={LOOK[a.kind].badge} />} />
                  ))}
                  {endingAsks.map((p) => (
                    <ListRow key={`end-${p.id}`} to={`/contract/${p.lease.id}`} icon="alert" title={p.name}
                      subtitle={`${p.tenant}${t('common.sep')}${t('ending.dashLandlord')}`} trailing={<StatusBadge status="new" />} />
                  ))}
                  {waiting.map((p) => (
                    <ListRow key={p.id} to={`/landlord/properties/${p.id}/leases`} icon="key" title={p.name}
                      subtitle={p.status === 'vacant' ? t('landlord.vacantHint') : t('landlord.waitingFor', { email: p.tenantEmail })} trailing={<StatusBadge status={p.status} />} />
                  ))}
                </List>
              )}
            </section>
            {endingSoon.length > 0 && (
              <section aria-labelledby="ending-soon">
                <h2 id="ending-soon" className="h-section">{t('home.endingSoon')}</h2>
                <p className="muted mb-3 mt-1">{t('home.endingHint')}</p>
                <List>{endingSoon.map((e) => (
                  <ListRow key={e.leaseId} to={e.link} icon="key" title={e.property} subtitle={t('home.endsOn', { date: fmtDate(e.end, lang) })} />
                ))}</List>
              </section>
            )}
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