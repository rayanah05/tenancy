import { useTranslation } from 'react-i18next'
import { ButtonLink, Card, Icon } from '../../components/ui'
import { WhatsAppButton } from '../../components/Contract'
import { useOutletContext } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import { apiEnabled } from '../../lib/api'
import { getRent } from '../../lib/rent'
import { fmtDate } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'

export default function LeaseOverview() {
  const { t, i18n } = useTranslation()
  const { lease: l } = useOutletContext()
  const { notify } = useApp()
  // Live: the next payment from the server. It loads quietly; the row appears when it arrives.
  const rent = useLoad(() => (apiEnabled ? getRent(l.id) : null), [l.id])
  const next = rent.data?.nextDue
    ? [[t('tenant.nextRentLabel'), `${fmtDate(rent.data.nextDue, i18n.language)}${t('common.sep')}${t('common.bhd', { amount: rent.data.nextAmount })}`]]
    : []
  const rows = [
    ...next,
    [t('tenant.landlord'), l.landlord],
    [t('property.monthlyRent'), t('common.bhd', { amount: l.rent })],
    [t('property.rentDue'), t('property.dueDay', { day: l.dueDay })],
    [t('property.leasePeriod'), l.period],
  ]
  return (
    <div className="max-w-2xl">
      <Card className="space-y-4">
        <dl className="divide-y divide-ink-line text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-ink-muted">{k}</dt><dd className="text-end font-medium">{v}</dd></div>
          ))}
        </dl>
        {l.hasContract && <ButtonLink to={`/contract/${l.id}`} variant="secondary" full><Icon name="receipt" className="h-4 w-4" />{t('contract.view')}</ButtonLink>}
        {l.bank && (
          <div className="rounded-xl bg-brand-50 p-3.5">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-800"><Icon name="bank" className="h-4 w-4" />{t('tenant.payTo')}</p>
            {l.bank.name && <p dir="auto" className="mt-1 font-semibold">{l.bank.name}</p>}
            {l.bank.iban && (
              <p className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <bdi className="font-mono text-[15px] tracking-wide">{l.bank.iban.replace(/(.{4})/g, '$1 ').trim()}</bdi>
                <button type="button" onClick={() => { navigator.clipboard?.writeText(l.bank.iban); notify(t('tenant.ibanCopied')) }}
                  className="min-h-[36px] rounded-lg bg-white px-3 text-sm font-semibold text-brand-700 hover:bg-brand-100">{t('tenant.copy')}</button>
              </p>
            )}
          </div>
        )}
        <WhatsAppButton full phone={l.landlordPhone} label={t('contract.waLandlord')} text={t('contract.waHelloLandlord', { property: l.property })} />
      </Card>
    </div>
  )
}