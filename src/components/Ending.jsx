import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Card, Field, Icon } from './ui'
import { WhatsAppButton } from './Contract'
import { api } from '../lib/api'

const DAY = 86400000
const iso = (d) => new Date(d).toISOString().slice(0, 10)
const plusDays = (n) => iso(Date.now() + n * DAY)
const fmt = (d, lang) => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-BH' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

// Ending the lease early, on the contract page (FR-22).
// Ask → talk (call / WhatsApp) → agree, suggest another date or decline → notice only if that fails.
export default function EndingPanel({ lease, role, onChange }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const e = lease.ending
  const me = role
  const them = role === 'landlord' ? 'tenant' : 'landlord'
  const otherName = role === 'landlord' ? lease.tenantName : lease.landlordName
  const otherPhone = role === 'landlord' ? lease.tenantPhone : lease.landlordPhone
  const [mode, setMode] = useState(null) // 'ask' | 'agree' | 'counter' | 'decline' | 'notice'
  const [form, setForm] = useState({ reason: '', date: '', note: '', signature: '' })
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (ev) => setForm({ ...form, [k]: ev.target.value })

  if (lease.status !== 'active' && !(e && ['agreed', 'notice'].includes(e.status))) return null

  const send = async (path, body) => {
    setBusy(true); setProblem(''); setErrors({})
    try {
      await api(`/api/leases/${lease.id}/ending${path}`, { method: 'POST', body })
      setMode(null); setForm({ reason: '', date: '', note: '', signature: '' })
      onChange()
    } catch (err) { setErrors(err.details || {}); setProblem(err.message) } finally { setBusy(false) }
  }

  const open = e && e.status === 'requested'
  const myTurn = open && e.awaiting === me
  const waitingDays = open ? (Date.now() - new Date(e.openedAt).getTime()) / DAY : 0
  const canNotice = (e && e.status === 'declined' && e.requestedBy === me) || (open && !myTurn && waitingDays >= 7)
  const who = (r) => (r === me ? t('ending.you') : otherName || t(`ending.${r}`))

  const contact = (
    <div className="flex flex-wrap gap-2">
      {otherPhone && <a href={`tel:${otherPhone.replace(/[^+0-9]/g, '')}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-ink-field bg-white px-4 text-sm font-semibold hover:bg-ink-soft">{t('ending.call', { name: otherName || t(`ending.${them}`) })}</a>}
      <WhatsAppButton phone={otherPhone} label={t('ending.whatsapp')} text={t('ending.waText', { property: lease.property?.name })} />
    </div>
  )

  return (
    <Card className="mt-5 print:hidden">
      <h2 className="h-section">{t('ending.title')}</h2>

      {/* Finished: agreed by both, or notice given */}
      {e && e.status === 'agreed' && <div className="mt-3"><Alert tone="success">{t('ending.agreedText', { date: fmt(lease.end, lang) })}</Alert></div>}
      {e && e.status === 'notice' && <div className="mt-3"><Alert tone="success">{t('ending.noticeText', { who: who(e.requestedBy), date: fmt(lease.end, lang) })}</Alert></div>}

      {/* An open request */}
      {open && (
        <div className="mt-3 space-y-3">
          <div className="rounded-xl bg-brand-50 p-4 text-sm">
            <p className="font-semibold">{t('ending.requestLine', { who: who(e.requestedBy), date: fmt(e.date, lang) })}</p>
            <p className="mt-1 text-ink-muted">{t('ending.reasonLabel')}: {e.reason}</p>
            <p className="mt-2 font-semibold text-brand-700">{myTurn ? t('ending.yourTurn') : t('ending.waitingFor', { name: otherName || t(`ending.${them}`) })}</p>
          </div>
          <p className="text-sm">{t('ending.talkFirst')}</p>
          {contact}
          {myTurn && !mode && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Button type="button" onClick={() => setMode('agree')}>{t('ending.agree')}</Button>
              <Button type="button" variant="secondary" onClick={() => setMode('counter')}>{t('ending.counter')}</Button>
              <Button type="button" variant="secondary" onClick={() => setMode('decline')}>{t('ending.decline')}</Button>
            </div>
          )}
          {!myTurn && !mode && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" disabled={busy} onClick={() => send('/withdraw')}>{t('ending.withdraw')}</Button>
              {canNotice && <Button type="button" variant="secondary" onClick={() => setMode('notice')}>{t('ending.giveNotice')}</Button>}
            </div>
          )}
        </div>
      )}

      {/* Declined */}
      {e && e.status === 'declined' && (
        <div className="mt-3 space-y-3">
          <Alert>{e.requestedBy === me ? t('ending.declinedForYou', { name: otherName || t(`ending.${them}`) }) : t('ending.youDeclined')}</Alert>
          {canNotice && !mode && <><p className="text-sm">{t('ending.noticeHint')}</p>{contact}<Button type="button" variant="secondary" onClick={() => setMode('notice')}>{t('ending.giveNotice')}</Button></>}
        </div>
      )}

      {/* Nothing open yet */}
      {lease.status === 'active' && (!e || ['withdrawn', 'declined'].includes(e.status)) && !mode && !(e?.status === 'declined' && e.requestedBy === me) && (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-ink-muted">{t('ending.intro')}</p>
          <Button type="button" variant="secondary" onClick={() => setMode('ask')}>{t('ending.ask')}</Button>
        </div>
      )}

      {mode && (
        <EndingForm mode={mode} form={form} set={set} errors={errors} problem={problem} busy={busy} lease={lease}
          onCancel={() => { setMode(null); setProblem(''); setErrors({}) }}
          onSubmit={() => {
            if (mode === 'ask') send('', { reason: form.reason, date: form.date, signature: form.signature })
            if (mode === 'notice') send('/notice', { reason: form.reason, date: form.date, signature: form.signature })
            if (mode === 'agree') send('/respond', { action: 'agree', signature: form.signature })
            if (mode === 'counter') send('/respond', { action: 'counter', date: form.date, note: form.note, signature: form.signature })
            if (mode === 'decline') send('/respond', { action: 'decline', note: form.note })
          }} />
      )}

      {e && e.history?.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-brand-700">{t('ending.history')}</summary>
          <ol className="mt-2 space-y-2 text-sm">
            {e.history.map((h, i) => (
              <li key={i} className="border-s-2 border-brand-200 ps-3">
                <span className="font-semibold">{h.name}</span> {t(`ending.h_${h.action}`, { date: h.date ? fmt(h.date, lang) : '' })}
                {h.note && <span className="block text-ink-muted">“{h.note}”</span>}
                <span className="block text-xs text-ink-muted">{new Date(h.at).toLocaleString(lang === 'ar' ? 'ar-BH' : 'en-GB')}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </Card>
  )
}

function EndingForm({ mode, form, set, errors, problem, busy, onCancel, onSubmit, lease }) {
  const { t } = useTranslation()
  const id = useId()
  const needsDate = ['ask', 'counter', 'notice'].includes(mode)
  const needsReason = ['ask', 'notice'].includes(mode)
  const needsNote = ['counter', 'decline'].includes(mode)
  const signs = mode !== 'decline'
  const minDate = mode === 'notice' ? plusDays(30) : plusDays(0)
  const maxDate = iso(new Date(lease.end).getTime() - DAY)
  return (
    <form noValidate className="mt-4 space-y-4 rounded-xl border border-ink-line p-4" onSubmit={(ev) => { ev.preventDefault(); onSubmit() }} aria-labelledby={id}>
      <h3 id={id} className="font-semibold">{t(`ending.form_${mode}`)}</h3>
      {mode === 'notice' && <p className="text-sm text-ink-muted">{t('ending.noticeRule')}</p>}
      {problem && <Alert>{problem}</Alert>}
      {needsReason && <Field as="textarea" label={t('ending.reasonLabel')} required value={form.reason} onChange={set('reason')} error={errors.reason} maxLength={500} />}
      {needsDate && <Field label={t('ending.dateLabel')} type="date" required min={minDate} max={maxDate} value={form.date} onChange={set('date')} error={errors.date} />}
      {needsNote && <Field as="textarea" label={t('ending.noteLabel')} value={form.note} onChange={set('note')} error={errors.note} maxLength={500} />}
      {signs && <Field label={t('contract.signLabel')} hint={t('ending.signHint')} required autoComplete="name" value={form.signature} onChange={set('signature')} error={errors.signature} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>{busy ? t('common.wait') : t(`ending.submit_${mode}`)}</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>{t('common.cancel')}</Button>
      </div>
      {mode !== 'decline' && <p className="flex items-start gap-2 text-xs text-ink-muted"><Icon name="alert" className="h-4 w-4 shrink-0" />{t('ending.legalNote')}</p>}
    </form>
  )
}
