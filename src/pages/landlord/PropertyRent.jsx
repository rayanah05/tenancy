import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import { Alert, Button, ButtonLink, Dialog, EmptyState, Field, Icon, LoadState } from '../../components/ui'
import { apiEnabled, openFile } from '../../lib/api'
import { confirmRent, dayLabel, getRent, monthLabel, proofPath, rejectRent, rentSummary, sampleSchedule, toRow } from '../../lib/rent'
import { useLoad } from '../../lib/useLoad'

// Colours for each month state, shared by the calendar and the list badges
const TONE = {
  paid: 'bg-ok-bg text-ok-fg', review: 'bg-warn-bg text-warn-fg', late: 'bg-bad-bg text-bad-fg',
  rejected: 'bg-bad-bg text-bad-fg', due: 'bg-brand-50 text-brand-700', upcoming: 'bg-ink-soft text-ink-muted',
}
const DOT = { paid: 'bg-ok-fg', review: 'bg-[#B8913A]', late: 'bg-bad-fg', upcoming: 'bg-ink-field' }
const SHOWN = 6

function Badge({ tone, children }) {
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[tone]}`}>{children}</span>
}

export default function PropertyRent() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { notify } = useApp()
  const { property: p, base } = useOutletContext()
  const leaseId = p.lease?.id
  // Live: the months come from the API. Prototype: the sample months, changed in place.
  const rent = useLoad(() => (apiEnabled && p.tenant && leaseId ? getRent(leaseId) : null), [leaseId])
  const [sampleRows, setSampleRows] = useState(() => (!apiEnabled && p.start && p.end ? sampleSchedule(p) : []))
  const [selected, setSelected] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const [reviewing, setReviewing] = useState(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [failed, setFailed] = useState('')
  const [busy, setBusy] = useState(false)

  if (!p.tenant) return <EmptyState icon="cash" title={t('landlord.noTenant')} text={t('property.inviteSent', { email: p.tenantEmail })} />
  if (apiEnabled && !rent.data) return <LoadState loading={rent.loading} error={rent.error} />

  // Oldest first, like the sample (the API sends newest first)
  const rows = apiEnabled ? [...rent.data.months].reverse().map(toRow) : sampleRows
  const sum = rentSummary(rows)

  // Newest first in the list: everything up to this month, then the next upcoming one
  const past = rows.filter((r) => r.status !== 'upcoming').reverse()
  const next = rows.find((r) => r.status === 'upcoming')
  const ordered = next ? [...past, next] : past
  const visible = showAll ? ordered : ordered.slice(0, SHOWN)
  const word = (r) => t(`rent.state.${r.status}`)
  const sub = (r) => {
    if (r.status === 'paid') return r.lateBy ? t('rent.paidLate', { date: dayLabel(r.paidOn, lang), days: r.lateBy }) : t('rent.paidOn', { date: dayLabel(r.paidOn, lang) })
    if (r.status === 'review') return t('rent.proofOn', { date: dayLabel(r.uploaded, lang) })
    if (r.status === 'rejected') return t('rent.rejectedBecause', { reason: r.reason })
    return t('rent.dueOn', { date: dayLabel(r.due, lang) })
  }
  const pick = (id) => {
    setSelected(id)
    if (!visible.some((r) => r.id === id)) setShowAll(true)
    window.setTimeout(() => document.getElementById(`rent-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50)
  }
  const update = (id, patch) => setSampleRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const open = (r) => { setReviewing(r); setReason(''); setError(''); setFailed('') }

  const confirm = async () => {
    if (!apiEnabled) {
      update(reviewing.id, { status: 'paid', paidOn: reviewing.paidOn, lateBy: 0, receipt: '0012' })
      setReviewing(null); notify(t('rent.confirmed')); return
    }
    setBusy(true); setFailed('')
    try {
      await confirmRent(leaseId, reviewing.id)
      setReviewing(null); notify(t('rent.confirmed')); rent.reload()
    } catch (err) {
      setFailed(err.message)
    } finally {
      setBusy(false)
    }
  }
  const reject = async () => {
    if (!reason.trim()) { setError(t('rent.errReason')); return }
    if (!apiEnabled) {
      update(reviewing.id, { status: 'rejected', reason: reason.trim() })
      setReviewing(null); notify(t('rent.rejectedMsg')); return
    }
    setBusy(true); setFailed('')
    try {
      await rejectRent(leaseId, reviewing.id, reason.trim())
      setReviewing(null); notify(t('rent.rejectedMsg')); rent.reload()
    } catch (err) {
      if (err.details?.reason) setError(err.details.reason)
      else setFailed(err.message)
    } finally {
      setBusy(false)
    }
  }
  // Opens the tenant's real file in a new tab (live only)
  const viewProof = () => openFile(proofPath(leaseId, reviewing.id)).catch((err) => setFailed(err.message))

  const action = (r) => {
    const m = monthLabel(r.month, lang)
    if (r.status === 'review') return <Button className="!min-h-[38px] px-4 text-sm" onClick={() => open(r)} aria-label={`${t('rent.review')}: ${m}`}>{t('rent.review')}</Button>
    if (r.status === 'late') return <Button variant="secondary" className="!min-h-[38px] px-4 text-sm" onClick={() => notify(t('rent.reminded', { name: p.tenant }))} aria-label={`${t('rent.remind')}: ${m}`}>{t('rent.remind')}</Button>
    if (r.status === 'paid') return <ButtonLink variant="ghost" to={`${base}/receipts`} className="!min-h-[38px] px-3 text-sm" aria-label={`${t('rent.receipt')}: ${m}`}><Icon name="receipt" className="h-4 w-4" />{t('rent.receipt')}</ButtonLink>
    return null
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-ink-soft p-3.5">
          <p className="text-xs text-ink-muted">{t('rent.collected')}</p>
          <p className="mt-0.5 whitespace-nowrap text-base font-bold sm:text-xl">{t('common.bhd', { amount: sum.collected.toLocaleString('en-GB') })}</p>
        </div>
        <div className="rounded-2xl bg-ink-soft p-3.5">
          <p className="text-xs text-ink-muted">{t('rent.waiting')}</p>
          <p className="mt-0.5 whitespace-nowrap text-base font-bold sm:text-xl">{sum.review}</p>
        </div>
        <div className="rounded-2xl bg-ink-soft p-3.5">
          <p className="text-xs text-ink-muted">{t('rent.lateCount')}</p>
          <p className={`mt-0.5 whitespace-nowrap text-base font-bold sm:text-xl ${sum.late ? 'text-bad-fg' : ''}`}>{sum.late}</p>
        </div>
      </div>

      <section aria-labelledby="rent-cal">
        <h2 id="rent-cal" className="h-section mb-3">{t('rent.calendar')}</h2>
        <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 xl:grid-cols-12">
          {rows.map((r) => (
            <li key={r.id}>
              {/* The button's name is its visible text plus hidden extras, so voice control can use what is shown */}
              <button type="button" onClick={() => pick(r.id)} aria-pressed={selected === r.id}
                className={`flex min-h-[52px] w-full flex-col items-center justify-center rounded-xl px-1 text-xs leading-tight transition ${TONE[r.status]} ${selected === r.id ? 'ring-2 ring-brand-600 ring-offset-2' : 'hover:brightness-95'}`}>
                <span className="font-semibold">
                  {monthLabel(r.month, lang, 'short')}<span className="sr-only"> {r.month.slice(0, 4)}</span>
                </span>
                <span className="mt-0.5 text-[11px]">
                  {r.status === 'upcoming' ? <span className="sr-only">{word(r)}</span> : t(`rent.short.${r.status}`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted" aria-hidden="true">
          {['paid', 'review', 'late', 'upcoming'].map((s) => <span key={s} className="inline-flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${DOT[s]}`} />{t(`rent.state.${s}`)}</span>)}
        </p>
      </section>

      <section aria-labelledby="rent-list">
        <h2 id="rent-list" className="h-section mb-3">{t('rent.months')}</h2>
        <ul className="rounded-2xl border border-ink-line bg-white px-2">
          {visible.map((r) => (
            <li key={r.id} id={`rent-${r.id}`}
              className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-ink-line px-2 py-3 first:border-t-0 ${selected === r.id ? 'rounded-xl bg-brand-50' : ''}`}>
              <span className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <span className="block text-sm font-semibold">{monthLabel(r.month, lang)}</span>
                <span className="block text-sm text-ink-muted sm:truncate">{t('common.bhd', { amount: r.amount })}{t('common.sep')}{sub(r)}</span>
              </span>
              <Badge tone={r.status}>{r.status === 'late' ? t('rent.lateDays', { count: r.days }) : word(r)}</Badge>
              <span className="ms-auto flex min-w-[96px] justify-end">{action(r)}</span>
            </li>
          ))}
        </ul>
        {ordered.length > SHOWN && (
          <Button variant="ghost" className="mt-2 w-full" onClick={() => setShowAll(!showAll)}>
            {showAll ? t('rent.showLess') : t('rent.showAll', { count: rows.length })}
          </Button>
        )}
      </section>

      <Dialog open={!!reviewing} onClose={() => setReviewing(null)} title={reviewing ? t('rent.reviewTitle', { month: monthLabel(reviewing.month, lang) }) : ''}>
        {reviewing && (
          <>
            {failed && <div className="mb-4"><Alert>{failed}</Alert></div>}
            {apiEnabled ? (
              <Button variant="secondary" className="w-full" onClick={viewProof}><Icon name="file" className="h-4 w-4" />{t('rent.viewProof')}</Button>
            ) : (
              <div role="img" aria-label={`${t('rent.proof')}: ${reviewing.proof}`} className="grid h-40 place-items-center rounded-xl border border-dashed border-ink-line bg-ink-soft text-ink-muted">
                <span className="flex items-center gap-2 text-sm"><Icon name="file" />{reviewing.proof}</span>
              </div>
            )}
            <dl className="mt-4 grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-ink-muted">{t('property.tenant')}</dt><dd className="text-end font-medium">{p.tenant}</dd>
              <dt className="text-ink-muted">{t('rent.amount')}</dt><dd className="text-end font-medium">{t('common.bhd', { amount: reviewing.amount })}</dd>
              <dt className="text-ink-muted">{t('rent.paidOnLabel')}</dt><dd className="text-end font-medium">{dayLabel(reviewing.paidOn, lang)}</dd>
              {reviewing.reference && <><dt className="text-ink-muted">{t('rent.reference')}</dt><dd className="text-end font-medium" dir="ltr">{reviewing.reference}</dd></>}
            </dl>
            <div className="mt-4">
              <Field as="textarea" rows={2} label={t('rent.reasonIfReject')} placeholder={t('rent.reasonPh')} value={reason}
                onChange={(e) => { setReason(e.target.value); setError('') }} error={error} />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={reject} disabled={busy}>{t('common.reject')}</Button>
              <Button onClick={confirm} disabled={busy}>{t('common.confirm')}</Button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  )
}