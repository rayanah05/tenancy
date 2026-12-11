import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Alert, EmptyState, Field, FileField, Icon, LoadState, MonthStrip } from '../../components/ui'
import { months as sampleMonths, tenantLease as sample } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { getRent, monthLabel, uploadProof } from '../../lib/rent'
import { fmtDate } from '../../lib/tenant'
import { useLoad } from '../../lib/useLoad'

// Months the tenant can pay: due, late, rejected (try again) or paying ahead
const OPEN = ['due', 'late', 'rejected', 'upcoming']

export default function PayRent() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const navigate = useNavigate()
  const { lease } = useOutletContext()
  const rent = useLoad(() => (apiEnabled ? getRent(lease.id) : null), [lease.id])
  const [form, setForm] = useState({ date: '', ref: '', file: '', blob: null })
  const [errors, setErrors] = useState({})
  const [failed, setFailed] = useState('')
  const [sending, setSending] = useState(false)

  if (apiEnabled && !rent.data) return <LoadState loading={rent.loading} error={rent.error} />

  // The month to pay, and a strip of the 3 months before it
  let pay, strip
  if (apiEnabled) {
    const oldestFirst = [...rent.data.months].reverse()
    const i = oldestFirst.findIndex((m) => OPEN.includes(m.status))
    if (i < 0) return <EmptyState icon="check" title={t('tenant.allPaid')} text={t('tenant.allPaidText')} />
    const m = oldestFirst[i]
    pay = { id: m.id, month: monthLabel(m.month, lang), amount: m.amount, due: fmtDate(m.dueDate, lang) }
    strip = [
      ...oldestFirst.slice(Math.max(0, i - 3), i).map((x) => ({ label: monthLabel(x.month, lang, 'short'), status: x.status, statusText: t(`status.${x.status}`) })),
      { label: monthLabel(m.month, lang, 'short'), current: true },
    ]
  } else {
    pay = { month: sample.nextMonth, amount: sample.rent, due: sample.nextDue }
    strip = [
      ...sampleMonths.slice(1, 4).reverse().map((x) => ({ label: x.label.split(' ')[0], status: x.status, statusText: t(`status.${x.status}`) })),
      { label: sample.nextMonth, current: true },
    ]
  }

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.date) errs.date = t('tenant.errDate')
    if (!form.file) errs.file = t('tenant.errFile')
    setErrors(errs)
    setFailed('')
    if (Object.keys(errs).length) return
    const done = { state: { month: pay.month, amount: pay.amount } }
    if (!apiEnabled) return navigate('/tenant/lease/pay/submitted', done)
    setSending(true)
    try {
      await uploadProof(lease.id, pay.id, form)
      navigate('/tenant/lease/pay/submitted', done)
    } catch (err) {
      // The server's field messages go under the matching fields; anything else shows at the top
      const d = err.details || {}
      setErrors({ date: d.paidOn, ref: d.reference, file: d.proof })
      setFailed(d.paidOn || d.reference || d.proof ? '' : err.message)
      setSending(false)
    }
  }
  const count = Object.values(errors).filter(Boolean).length

  return (
    <form noValidate onSubmit={submit} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <MonthStrip items={strip} label={t('tenant.history')} />
        <section aria-labelledby="amount" className="relative flex flex-col items-center gap-1 rounded-[22px] border border-ink-line bg-white px-5 py-6 text-center">
          <span aria-hidden="true" className="tag-ring absolute start-4 top-4 h-3.5 w-3.5 text-ink-line" />
          <h2 id="amount" className="text-sm font-medium text-ink-muted">{t('tenant.payFor', { month: pay.month })}</h2>
          <p className="text-[40px] font-bold leading-tight">{t('common.bhd', { amount: pay.amount })}</p>
          <p className="rounded-full bg-brand-50 px-3 py-0.5 text-sm font-semibold text-brand-700">{t('tenant.dueDate')}: <bdi>{pay.due}</bdi></p>
        </section>
        <Alert tone="info">{t('tenant.howToPay')}</Alert>
      </div>
      <div className="space-y-4">
        {count > 0 && <Alert>{t('auth.errSummary', { count })}</Alert>}
        {failed && <Alert>{failed}</Alert>}
        {/* Side by side on medium screens; stacked when the form shares the page with the amount (lg and up) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Field label={t('tenant.paymentDate')} type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} error={errors.date} />
          <Field label={t('tenant.reference')} value={form.ref} maxLength={40} onChange={(e) => setForm({ ...form, ref: e.target.value })} placeholder="TRX12345" error={errors.ref} />
        </div>
                <FileField label={t('tenant.uploadProof')} required file={form.file} accept="image/png,image/jpeg,application/pdf"
          cta={t('common.addFile')} hint={t('common.proofTypes')}
          onChange={(name, blob) => setForm({ ...form, file: name, blob })} error={errors.file} />
        <button type="submit" disabled={sending} className="flex min-h-[60px] w-full items-center gap-3 rounded-full bg-brand-50 p-1.5 text-base font-bold text-brand-700 hover:bg-brand-100 disabled:opacity-60">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-white"><Icon name="chevron" flip className="h-5 w-5" /></span>
          {t('tenant.submitProof')}
        </button>
      </div>
    </form>
  )
}