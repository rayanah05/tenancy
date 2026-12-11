import { useId, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import SignaturePad, { emptySignature, signatureReady, signaturePayload } from '../../components/SignaturePad'
import { Alert, Button, Card, Field, FieldError, Icon, List, ListRow, LoadState, StatusBadge, ConfirmDialog } from '../../components/ui'
import { ContractTerms, WhatsAppButton } from '../../components/Contract'
import { useApp } from '../../context/AppContext'
import { apiEnabled } from '../../lib/api'
import { createLease, listLeases, resendInvite, withdrawInvite } from '../../lib/landlord'
import { useLoad } from '../../lib/useLoad'

const period = (d, lang) => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-BH' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const EMPTY = { email: '', phone: '', start: '', end: '', rent: '', due: '1', kind: 'standard', terms: '', file: null, agree: false }

export default function PropertyLeases() {
  const [ask, setAsk] = useState(null) // invite waiting for a yes/no before it is withdrawn
  const { t, i18n } = useTranslation()
  const { user } = useApp()
  const { property: p, reload: reloadProperty } = useOutletContext()
  const leases = useLoad(() => listLeases(p.id), [p.id])
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [sign, setSign] = useState(() => emptySignature(user.name))
  const [errors, setErrors] = useState({})
  const [sent, setSent] = useState(null) // { email, phone, link }
  const ids = { kind: useId(), file: useId(), agree: useId() }
  // Editing a field clears its old error message straight away
  const unerror = (k) => setErrors((x) => (x[k] ? { ...x, [k]: undefined } : x))
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); unerror(k) }
  const hasOpenInvite = apiEnabled && leases.data?.some((l) => l.status === 'pending')

  const inviteText = (link) => t('contract.waInvite', { landlord: user.name, property: p.name, link })

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = t('auth.errEmail')
    if (form.start && form.end && form.end <= form.start) errs.end = t('property.errDates')
    if (!form.start) errs.start = t('property.errDates')
    if (!(Number(form.rent) > 0)) errs.rent = t('property.errRent')
    if (!(Number(form.due) >= 1 && Number(form.due) <= 28)) errs.due = t('property.errDueDay')
    if (form.kind === 'upload' && !form.file) errs.file = t('contract.errFile')
    if (!signatureReady(sign)) errs.signature = sign.method === 'draw' ? t('sign.errDraw') : t('sign.errType')
    if (!form.agree) errs.agree = t('contract.errAgree')
    setErrors(errs)
    setProblem('')
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      const res = await createLease(p.id, { ...form, ...signaturePayload(sign) })
      setSent({ email: form.email, phone: form.phone, link: res?.inviteUrl })
      setForm(EMPTY); setSign(emptySignature(user.name))
      if (apiEnabled) { leases.reload(); reloadProperty() }
    } catch (err) {
      const d = err.details || {}
      setErrors({ email: d.tenantEmail, phone: d.tenantPhone, start: d.start, end: d.end, rent: d.rent, due: d.dueDay, file: d.contractFile, signature: d.signature, agree: d.agree, terms: d.terms })
      setProblem(err.message)
    } finally { setBusy(false) }
  }

  const act = async (fn, okMessage) => {
    setProblem('')
    try {
      const res = await fn()
      if (res?.inviteUrl) setSent({ ...okMessage, link: res.inviteUrl })
      leases.reload(); reloadProperty()
    } catch (err) { setProblem(err.message) }
  }

  // What the contract will say, shown before signing
  const draft = form.start && form.end && Number(form.rent) > 0 ? {
    kind: form.kind, property: { name: p.name, address: p.address, type: p.type, bedrooms: p.bedrooms },
    landlord: { name: user.name, email: user.email }, tenantEmail: form.email || '…', start: form.start, end: form.end,
    rent: Number(form.rent), dueDay: Number(form.due), extraTerms: form.kind === 'standard' ? form.terms : '',
    file: form.kind === 'upload' && form.file ? { name: form.file.name } : null, cancellation: { noticeDays: 30 },
  } : null

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <h2 className="h-section mb-4">{t('property.newLease')}</h2>
        {sent && (
          <div className="mb-4 space-y-3">
            <Alert tone="success">{t('property.inviteSent', { email: sent.email })}</Alert>
            {sent.link && (
              <div className="flex flex-wrap gap-2">
                <WhatsAppButton phone={sent.phone} anyone text={inviteText(sent.link)} label={t('contract.waSendInvite')} />
                <Button type="button" variant="secondary" onClick={() => navigator.clipboard?.writeText(sent.link)}>{t('contract.copyLink')}</Button>
              </div>
            )}
          </div>
        )}
        {hasOpenInvite ? <p className="muted">{t('contract.oneInvite')}</p> : (
          <form noValidate onSubmit={submit} className="space-y-4">
            {problem && <Alert>{problem}</Alert>}
            <Field label={t('property.tenantEmail')} hint={t('property.tenantEmailHint')} type="email" required value={form.email} onChange={set('email')} error={errors.email} />
            <Field label={t('contract.tenantPhone')} hint={t('contract.tenantPhoneHint')} type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="+973 3333 4444" />
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('property.startDate')} type="date" required value={form.start} onChange={set('start')} error={errors.start} />
              <Field label={t('property.endDate')} type="date" required value={form.end} onChange={set('end')} error={errors.end} />
              <Field label={t('property.rentAmount')} type="number" inputMode="decimal" min="0" step="0.001" required value={form.rent} onChange={set('rent')} error={errors.rent} />
              <Field label={t('property.dueDayLabel')} type="number" inputMode="numeric" min="1" max="28" required value={form.due} onChange={set('due')} error={errors.due} />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">{t('contract.kindLabel')}</legend>
              {['standard', 'upload'].map((k) => (
                <label key={k} className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border p-3 ${form.kind === k ? 'border-brand-600 bg-brand-50' : 'border-ink-field bg-white'}`}>
                  <input type="radio" name={ids.kind} value={k} checked={form.kind === k} onChange={set('kind')} className="mt-1 h-4 w-4 accent-brand-600" />
                  <span><span className="block font-semibold">{t(`contract.kind_${k}`)}</span><span className="block text-xs text-ink-muted">{t(`contract.kind_${k}_hint`)}</span></span>
                </label>
              ))}
            </fieldset>

            {form.kind === 'standard' ? (
              <Field as="textarea" label={t('contract.extraTerms')} hint={t('contract.extraTermsHint')} value={form.terms} onChange={set('terms')} error={errors.terms} maxLength={3000} />
            ) : (
              <div>
                <label htmlFor={ids.file} className="text-sm font-semibold">{t('contract.fileLabel')}</label>
                <p className="mt-0.5 text-xs text-ink-muted">{t('contract.fileHint')}</p>
                <input id={ids.file} type="file" accept="application/pdf,.pdf" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })}
                  aria-invalid={errors.file ? 'true' : undefined} aria-describedby={errors.file ? `${ids.file}-err` : undefined}
                  className="mt-1.5 block w-full rounded-xl border border-ink-field bg-white p-2.5 text-sm file:me-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-brand-700" />
                {errors.file && <FieldError id={`${ids.file}-err`}>{errors.file}</FieldError>}
              </div>
            )}

            {draft && (
              <details className="rounded-xl border border-ink-line bg-white p-3">
                <summary className="cursor-pointer text-sm font-semibold text-brand-700">{t('contract.preview')}</summary>
                <div className="mt-3"><ContractTerms terms={draft} /></div>
              </details>
            )}

            <div className="space-y-3 rounded-xl bg-ink-soft p-3">
              <SignaturePad value={sign} onChange={(v) => { setSign(v); unerror('signature') }} error={errors.signature} />
              <div>
                <label htmlFor={ids.agree} className="flex cursor-pointer items-start gap-3 text-sm">
                  <input id={ids.agree} type="checkbox" checked={form.agree} onChange={(e) => { setForm({ ...form, agree: e.target.checked }); unerror('agree') }} className="mt-0.5 h-5 w-5 accent-brand-600"
                    aria-invalid={errors.agree ? 'true' : undefined} aria-describedby={errors.agree ? `${ids.agree}-err` : undefined} />
                  <span>{t('contract.agreeLandlord')}</span>
                </label>
                {errors.agree && <FieldError id={`${ids.agree}-err`}>{errors.agree}</FieldError>}
              </div>
            </div>
            <Button type="submit" full disabled={busy}>{busy ? t('common.wait') : t('contract.signAndSend')}</Button>
          </form>
        )}
      </Card>

      <section aria-labelledby="all-leases">
        <h2 id="all-leases" className="h-section mb-3">{t('property.allLeases')}</h2>
        {apiEnabled ? (
          !leases.data ? <LoadState loading={leases.loading} error={leases.error} />
            : leases.data.length === 0 ? <p className="muted">{t('property.noLeases')}</p>
              : <ul className="space-y-3">{leases.data.map((l) => (
                <li key={l.id} className="card p-4 sm:p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{l.tenantName || l.tenantEmail}</p>
                      <p className="text-sm text-ink-muted">{period(l.start, i18n.language)} – {period(l.end, i18n.language)}{t('common.sep')}{t('common.bhd', { amount: l.rent })}</p>
                    </div>
                    <StatusBadge status={l.status === 'pending' ? 'inviteSent' : l.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {l.contract && <Link to={`/contract/${l.id}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-ink-field bg-white px-3 text-sm font-semibold hover:bg-ink-soft"><Icon name="receipt" className="h-4 w-4" />{t('contract.view')}</Link>}
                    {l.status === 'pending' && <>
                      <Button type="button" variant="secondary" onClick={() => act(() => resendInvite(l.id), { email: l.tenantEmail, phone: l.tenantPhone })}>{t('contract.resend')}</Button>
                      <Button type="button" variant="secondary" onClick={() => setAsk(l.id)}>{t('contract.withdraw')}</Button>
                    </>}
                  </div>
                </li>))}</ul>
        ) : <List>
          {p.tenant
            ? <ListRow icon="key" title={p.tenant} subtitle="Jan – Dec 2026" trailing={<StatusBadge status="active" />} />
            : <ListRow icon="key" title={p.tenantEmail} subtitle="Dec 2026 – Nov 2027" trailing={<StatusBadge status="inviteSent" />} />}
          <ListRow icon="key" title="Hasan Mahdi" subtitle="2025" trailing={<StatusBadge status="ended" />} />
        </List>}
      </section>
      <ConfirmDialog open={Boolean(ask)} title={t('contract.withdrawConfirm')} text={t('confirm.withdrawText')} danger
        confirmLabel={t('contract.withdraw')} cancelLabel={t('confirm.keep')} onConfirm={() => act(() => withdrawInvite(ask))} onClose={() => setAsk(null)} />
    </div>
  )
}
