import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Card, Field, List, ListRow, LoadState, StatusBadge } from '../../components/ui'
import { apiEnabled } from '../../lib/api'
import { createLease, listLeases } from '../../lib/landlord'
import { useLoad } from '../../lib/useLoad'

const period = (d) => new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })

export default function PropertyLeases() {
  const { t } = useTranslation()
  const { property: p, reload: reloadProperty } = useOutletContext()
  const leases = useLoad(() => listLeases(p.id), [p.id])
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ email: '', start: '', end: '', rent: '', due: '1' })
  const [errors, setErrors] = useState({})
  const [sent, setSent] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = t('auth.errEmail')
    if (form.start && form.end && form.end <= form.start) errs.end = t('property.errDates')
    if (!form.start) errs.start = t('property.errDates')
    if (!(Number(form.rent) > 0)) errs.rent = t('property.errRent')
    if (!(Number(form.due) >= 1 && Number(form.due) <= 28)) errs.due = t('property.errDueDay')
    setErrors(errs)
    setProblem('')
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await createLease(p.id, form)
      setSent(form.email)
      setForm({ email: '', start: '', end: '', rent: '', due: '1' })
      if (apiEnabled) { leases.reload(); reloadProperty() }
    } catch (err) {
      const d = err.details || {}
      setErrors({ email: d.tenantEmail, start: d.start, end: d.end, rent: d.rent, due: d.dueDay })
      setProblem(err.message)
    } finally { setBusy(false) }
  }
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <h2 className="h-section mb-4">{t('property.newLease')}</h2>
        <form noValidate onSubmit={submit} className="space-y-4">
          {sent && <Alert tone="success">{t('property.inviteSent', { email: sent })}</Alert>}
          {problem && <Alert>{problem}</Alert>}
          <Field label={t('property.tenantEmail')} hint={t('property.tenantEmailHint')} type="email" required value={form.email} onChange={set('email')} error={errors.email} />
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('property.startDate')} type="date" required value={form.start} onChange={set('start')} error={errors.start} />
            <Field label={t('property.endDate')} type="date" required value={form.end} onChange={set('end')} error={errors.end} />
            <Field label={t('property.rentAmount')} type="number" inputMode="decimal" min="0" step="0.001" required value={form.rent} onChange={set('rent')} error={errors.rent} />
            <Field label={t('property.dueDayLabel')} type="number" inputMode="numeric" min="1" max="28" required value={form.due} onChange={set('due')} error={errors.due} />
          </div>
          <Button type="submit" full disabled={busy}>{busy ? t('common.wait') : t('property.sendInvite')}</Button>
        </form>
      </Card>
      <section aria-labelledby="all-leases">
        <h2 id="all-leases" className="h-section mb-3">{t('property.allLeases')}</h2>
        {apiEnabled ? (
          !leases.data ? <LoadState loading={leases.loading} error={leases.error} />
            : leases.data.length === 0 ? <p className="muted">{t('property.noLeases')}</p>
              : <List>{leases.data.map((l) => (
                <ListRow key={l.id} icon="key" title={l.tenantName || l.tenantEmail} subtitle={`${period(l.start)} – ${period(l.end)} · ${t('common.bhd', { amount: l.rent })}`}
                  trailing={<StatusBadge status={l.status === 'pending' ? 'inviteSent' : l.status} />} />))}</List>
        ) : <List>
          {p.tenant
            ? <ListRow icon="key" title={p.tenant} subtitle="Jan – Dec 2026" trailing={<StatusBadge status="active" />} />
            : <ListRow icon="key" title={p.tenantEmail} subtitle="Dec 2026 – Nov 2027" trailing={<StatusBadge status="inviteSent" />} />}
          <ListRow icon="key" title="Hasan Mahdi" subtitle="2025" trailing={<StatusBadge status="ended" />} />
        </List>}
      </section>
    </div>
  )
}
