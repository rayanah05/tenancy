import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import { RoleSwitch } from '../../components/Layout'
import { EmptyState, List, ListRow, LoadState, StatusBadge, Greeting } from '../../components/ui'
import { api, apiEnabled } from '../../lib/api'
import { getRent, monthLabel } from '../../lib/rent'
import { listRequests } from '../../lib/requests'
import { fmtDate, myLeases } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'
import { months, requests, tenantLease as l } from '../../data/mock'

// A month that is not due yet shows as Due on the home screen
const badgeOf = (status) => (status === 'upcoming' ? 'due' : status)

// Everything the tenant's home screen needs, in one load
async function loadHome() {
  const [leases, sum] = await Promise.all([myLeases(), api('/api/dashboard/tenant')])
  const a = leases.active
  const [rent, reqs] = a ? await Promise.all([getRent(a.id), listRequests(a.id)]) : [null, []]
  return { ...leases, sum, rent, reqs }
}

function TenantHomeLive() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { user } = useApp()
  const { data, error, loading } = useLoad(loadHome)
  const a = data?.active
  const sum = data?.sum || {}
  const ending = sum.endingSoon?.[0]
  const onTime = sum.onTime || { paid: 0, onTime: 0 }
  const recent = data?.rent ? data.rent.months.filter((m) => m.status !== 'upcoming').slice(0, 4) : []
  const open = (data?.reqs || []).filter((r) => r.status !== 'fixed')
  return (
    <>
      <RoleSwitch className="mb-5 lg:hidden" />
      <Greeting name={user.first}>{t('greet.tenantSub')}</Greeting>
      {!data ? <LoadState loading={loading} error={error} /> : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="space-y-5">
            {a ? (
              <div className="flex flex-col">
                <div aria-hidden="true" className="mx-4 h-10 rounded-t-[18px] bg-brand-200" />
                <section aria-labelledby="next" className="tag -mt-4 shadow-[0_-4px_14px_rgba(27,34,48,0.15)]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 font-bold"><span className="tag-ring" aria-hidden="true" />{a.property.name}{t('common.sep')}{a.property.address}</span>
                    <StatusBadge status={badgeOf(sum.nextStatus || 'paid')} />
                  </div>
                  <h2 id="next" className="mt-3 text-sm font-normal text-brand-100">
                    {sum.nextDue ? <>{t('tenant.nextRentLabel')}: <bdi>{fmtDate(sum.nextDue, lang)}</bdi></> : t('tenant.allPaid')}
                  </h2>
                  <p className="text-[34px] font-bold leading-tight">{t('common.bhd', { amount: sum.nextAmount ?? a.rent })}</p>
                  <Link to="/tenant/lease/pay" className="mt-4 flex min-h-[48px] items-center justify-center rounded-xl bg-white text-[15px] font-bold text-brand-700 hover:bg-brand-50">{t('tenant.payRent')}</Link>
                </section>
              </div>
            ) : data.invites.length === 0 && (
              <EmptyState title={t('tenant.noLeaseTitle')} text={t('tenant.noLeaseText')} />
            )}
            {a?.ending?.status === 'requested' && a.ending.awaiting === 'tenant' && (
              <Link to={`/contract/${a.id}`} className="block rounded-xl border border-brand-300 bg-brand-50 p-3.5 text-sm font-semibold text-brand-800 hover:bg-brand-100">{t('ending.dashTenant')}</Link>
            )}
            {ending && (
              <Link to={ending.link} className="block rounded-xl border border-[#E8D9B5] bg-warn-bg p-3.5 text-sm text-warn-fg hover:brightness-95">
                <span className="block font-semibold">{t('home.yourEnding', { date: fmtDate(ending.end, lang) })}</span>
                <span className="mt-0.5 block">{t('home.yourEndingHint')}</span>
              </Link>
            )}
            {a && (
              <div className={`grid gap-3 ${onTime.paid > 0 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {onTime.paid > 0 && (
                  <div className="rounded-2xl bg-ok-bg p-3.5"><p className="text-xs text-ok-fg">{t('tenant.onTime')}</p><p className="mt-0.5 text-lg font-bold text-[#1F3D2A]">{t('tenant.onTimeValue', { n: onTime.onTime, total: onTime.paid })}</p></div>
                )}
                <div className="card p-3.5 sm:p-3.5"><p className="text-xs text-ink-muted">{t('tenant.landlord')}</p><p className="mt-0.5 text-base font-bold">{a.landlordName}</p></div>
              </div>
            )}
            {open.length > 0 && (
              <section aria-labelledby="reqs">
                <h2 id="reqs" className="h-section mb-3">{t('tenant.myRequests')}</h2>
                <List>{open.map((r) => (
                  <ListRow key={r.id} to={`/tenant/lease/requests/${r.id}`} icon="wrench" title={r.title} subtitle={fmtDate(r.createdAt, lang)} trailing={<StatusBadge status={r.status} />} />
                ))}</List>
              </section>
            )}
          </div>
          <div className="space-y-6">
            {recent.length > 0 && (
              <section aria-labelledby="recent">
                <h2 id="recent" className="h-section mb-3">{t('tenant.recentPayments')}</h2>
                <List>{recent.map((m) => (
                  <ListRow key={m.id} to="/tenant/lease/history" icon="receipt" title={monthLabel(m.month, lang)}
                    subtitle={m.status === 'paid' && m.proof ? t('rent.paidOn', { date: fmtDate(m.proof.paidOn, lang) }) : t('rent.dueOn', { date: fmtDate(m.dueDate, lang) })}
                    trailing={<StatusBadge status={badgeOf(m.status)} />} />
                ))}</List>
              </section>
            )}
            {data.invites.length > 0 && (
              <section aria-labelledby="invites">
                <h2 id="invites" className="h-section mb-3">{t('tenant.invites')}</h2>
                <List>{data.invites.map((inv) => (
                  <ListRow key={inv.id} to={`/tenant/invite?lease=${inv.id}`} icon="key" title={`${inv.property.name}${t('common.sep')}${inv.property.address}`}
                    subtitle={t('tenant.inviteFrom', { name: inv.landlordName })} trailing={<StatusBadge status="new" />} />
                ))}</List>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export default function TenantDashboard() {
  if (apiEnabled) return <TenantHomeLive />
  return <TenantHomeSample />
}

function TenantHomeSample() {
  const { t } = useTranslation()
  const { user } = useApp()
  const onTime = months.filter((m) => m.status === 'paid').length
  return (
    <>
      <RoleSwitch className="mb-5 lg:hidden" />
      <Greeting name={user.first}>{t('greet.tenantSub')}</Greeting>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          {/* Your lease as a key tag, with the next rent on it */}
          <div className="flex flex-col">
            <div aria-hidden="true" className="mx-4 h-10 rounded-t-[18px] bg-brand-200" />
            <section aria-labelledby="next" className="tag -mt-4 shadow-[0_-4px_14px_rgba(27,34,48,0.15)]">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-bold"><span className="tag-ring" aria-hidden="true" />{l.property}{t('common.sep')}{l.area}</span>
                <StatusBadge status="due" />
              </div>
              <h2 id="next" className="mt-3 text-sm font-normal text-brand-100">{t('tenant.nextRentLabel')}: <bdi>{l.nextDue}</bdi></h2>
              <p className="text-[34px] font-bold leading-tight">{t('common.bhd', { amount: l.rent })}</p>
              <Link to="/tenant/lease/pay" className="mt-4 flex min-h-[48px] items-center justify-center rounded-xl bg-white text-[15px] font-bold text-brand-700 hover:bg-brand-50">{t('tenant.payRent')}</Link>
            </section>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-ok-bg p-3.5"><p className="text-xs text-ok-fg">{t('tenant.onTime')}</p><p className="mt-0.5 text-lg font-bold text-[#1F3D2A]">{t('tenant.onTimeValue', { n: onTime, total: months.length })}</p></div>
            <div className="card p-3.5 sm:p-3.5"><p className="text-xs text-ink-muted">{t('tenant.landlord')}</p><p className="mt-0.5 text-base font-bold">{l.landlord}</p></div>
          </div>
          <section aria-labelledby="reqs">
            <h2 id="reqs" className="h-section mb-3">{t('tenant.myRequests')}</h2>
            <List>{requests.filter((r) => r.status !== 'fixed').map((r) => (
              <ListRow key={r.id} to={`/tenant/lease/requests/${r.id}`} icon="wrench" title={r.title} subtitle={r.date} trailing={<StatusBadge status={r.status} />} />
            ))}</List>
          </section>
        </div>
        <section aria-labelledby="recent">
          <h2 id="recent" className="h-section mb-3">{t('tenant.recentPayments')}</h2>
          <List>{months.slice(0, 4).map((m) => (
            <ListRow key={m.id} to="/tenant/lease/history" icon="receipt" title={m.label} subtitle={m.paidOn} trailing={<StatusBadge status={m.status} />} />
          ))}</List>
        </section>
      </div>
    </>
  )
}