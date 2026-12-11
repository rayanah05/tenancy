import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ButtonLink, Card, Icon, List, ListRow, StatusBadge } from '../../components/ui'
import { WhatsAppButton } from '../../components/Contract'

export function PhotoPlaceholder({ label, className = 'h-48' }) {
  return (
    <div role="img" aria-label={label} className={`grid place-items-center rounded-xl bg-gradient-to-br from-brand-50 to-ink-soft text-brand-700 ${className}`}>
      <Icon name="building" className="h-12 w-12 opacity-60" />
    </div>
  )
}
const fmt = (d, lang) => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-BH' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })

export default function PropertyOverview() {
  const { t, i18n } = useTranslation()
  const { property: p, base } = useOutletContext()
  return (
    <div className="max-w-2xl">
      <div className="space-y-4">
        <Card>
          <dl className="divide-y divide-ink-line text-sm">
            {(p.rent == null ? [[t('property.tenant'), t('landlord.noTenant')], [t('landlord.address'), p.address || p.area]]
              : [[t('property.tenant'), p.tenant || p.tenantEmail], [t('property.monthlyRent'), t('common.bhd', { amount: p.rent })],
                [t('property.rentDue'), t('property.dueDay', { day: p.dueDay })], [t('property.leasePeriod'), `${fmt(p.start, i18n.language)} – ${fmt(p.end, i18n.language)}`]]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-ink-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
            ))}
          </dl>
          {p.lease?.contract && (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ButtonLink to={`/contract/${p.lease.id}`} variant="secondary" full><Icon name="receipt" className="h-4 w-4" />{t('contract.view')}</ButtonLink>
              <WhatsAppButton full phone={p.lease.tenantPhone} label={t('contract.waTenant')} text={t('contract.waHelloTenant', { property: p.name })} />
            </div>
          )}
        </Card>
        <List>
          {p.rent == null
            ? <ListRow to={`${base}/leases`} icon="key" title={t('property.newLease')} trailing={<StatusBadge status="vacant" />} />
            : <ListRow to={`${base}/rent`} icon="receipt" title={t('property.thisMonth')} trailing={<StatusBadge status={p.status === 'inviteSent' ? 'pending' : p.status} />} />}
          <ListRow to={`${base}/requests`} icon="wrench" title={t('landlord.openRequests')} trailing={<span className="text-sm font-semibold">{p.openRequests}</span>} />
        </List>
      </div>
    </div>
  )
}
