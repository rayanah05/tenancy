import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Card, LoadState, PageTitle } from '../../components/ui'
import { tenantLease as sample } from '../../data/mock'
import { api, apiEnabled } from '../../lib/api'
import { useLoad } from '../../lib/useLoad'

const period = (a, b) => [a, b].map((d) => new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })).join(' – ')

export default function AcceptInvite() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') || params.get('lease')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const { data, error, loading } = useLoad(async () => {
    if (!apiEnabled) return { property: { name: sample.property, address: sample.area }, landlordName: sample.landlord, rent: sample.rent, dueDay: sample.dueDay, period: 'Jan – Dec 2026' }
    if (!token) return null
    const { lease } = await api(`/api/invites/${token}`)
    return { ...lease, period: period(lease.start, lease.end) }
  }, [token])

  const answer = async (choice) => {
    if (!apiEnabled) { navigate(choice === 'accept' ? '/tenant/lease' : '/welcome'); return }
    setBusy(true); setProblem('')
    try {
      await api(`/api/invites/${token}/${choice}`, { method: 'POST' })
      navigate(choice === 'accept' ? '/tenant' : '/welcome', { replace: true })
    } catch (err) { setProblem(err.message) } finally { setBusy(false) }
  }

  if (apiEnabled && !token) {
    return (
      <div className="mx-auto max-w-lg">
        <PageTitle sub={t('tenant.noInviteText')}>{t('tenant.inviteTitle')}</PageTitle>
        <Link to="/tenant" className="font-semibold text-brand-700 underline">{t('nav.home')}</Link>
      </div>
    )
  }
  if (!data) return <div className="mx-auto max-w-lg"><LoadState loading={loading} error={error} /></div>
  return (
    <div className="mx-auto max-w-lg">
      <PageTitle sub={t('tenant.inviteText', { name: data.landlordName })}>{t('tenant.inviteTitle')}</PageTitle>
      <Card>
        {problem && <div className="mb-4"><Alert>{problem}</Alert></div>}
        <h2 className="h-section">{data.property?.name}, {data.property?.address}</h2>
        <dl className="mt-3 divide-y divide-ink-line text-sm">
          {[[t('tenant.landlord'), data.landlordName], [t('property.monthlyRent'), t('common.bhd', { amount: data.rent })], [t('property.rentDue'), t('property.dueDay', { day: data.dueDay })], [t('property.leasePeriod'), data.period]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-ink-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
          ))}
        </dl>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => answer('decline')}>{t('tenant.decline')}</Button>
          <Button disabled={busy} onClick={() => answer('accept')}>{t('tenant.accept')}</Button>
        </div>
      </Card>
    </div>
  )
}
