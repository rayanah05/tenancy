// Rent: one row per month of the lease, with its status.
// In prototype mode the rows come from sampleSchedule(); in live mode they come from the API (see toRow).
import { api } from './api'

const TODAY = new Date('2026-12-09T00:00:00Z')
const DAY = 24 * 60 * 60 * 1000

// Every month from the lease start to its end, as 'YYYY-MM'
export function leaseMonths(start, end) {
  const out = []
  const d = new Date(`${start.slice(0, 7)}-01T00:00:00Z`)
  const last = new Date(`${end.slice(0, 7)}-01T00:00:00Z`)
  while (d <= last) { out.push(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() + 1) }
  return out
}

const dueDate = (month, dueDay) => new Date(`${month}-${String(dueDay).padStart(2, '0')}T00:00:00Z`)
export const daysLate = (month, dueDay, today = TODAY) => Math.max(0, Math.floor((today - dueDate(month, dueDay)) / DAY))

// Sample data that shows every state: paid, paid late, waiting review, late and upcoming
export function sampleSchedule(p) {
  return leaseMonths(p.start, p.end).map((month, i) => {
    const due = dueDate(month, p.dueDay || 1).toISOString().slice(0, 10)
    const base = { id: month, month, amount: p.rent, due }
    if (month === '2026-12') return { ...base, status: 'late', days: daysLate(month, p.dueDay || 1) }
    if (month === '2026-11') return { ...base, status: 'review', uploaded: '2026-12-08', paidOn: '2026-12-07', reference: 'TRX48213', proof: 'transfer-nov.jpg' }
    if (month > '2026-12') return { ...base, status: 'upcoming' }
    const late = month === '2026-09'
    const paidOn = late ? `${month}-04` : `${month}-0${1 + (i % 2)}`
    return { ...base, status: 'paid', paidOn, lateBy: late ? 3 : 0, receipt: String(i + 1).padStart(4, '0') }
  })
}

export function rentSummary(rows) {
  return {
    collected: rows.filter((r) => r.status === 'paid').reduce((s, r) => s + r.amount, 0),
    review: rows.filter((r) => r.status === 'review').length,
    late: rows.filter((r) => r.status === 'late').length,
  }
}

const loc = (lang) => (lang === 'ar' ? 'ar-BH' : 'en-GB')
const tidy = (s) => s.replace(/\bSept\b/, 'Sep')
export const monthLabel = (m, lang, style = 'long') => tidy(new Date(`${m}-01T00:00:00Z`).toLocaleDateString(loc(lang), { month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC' }))
export const dayLabel = (d, lang) => tidy(new Date(`${d}T00:00:00Z`).toLocaleDateString(loc(lang), { day: 'numeric', month: 'short', timeZone: 'UTC' }))

/* ---------- Live API ---------- */

// Months newest first, plus { nextDue, nextAmount, toReview }
export const getRent = (leaseId) => api(`/api/leases/${leaseId}/rent`)

// The tenant uploads proof: the date paid (YYYY-MM-DD), an optional reference, and the file itself
export function uploadProof(leaseId, monthId, { date, ref, blob }) {
  const body = new FormData()
  body.append('paidOn', date)
  body.append('reference', ref || '')
  body.append('proof', blob)
  return api(`/api/leases/${leaseId}/rent/${monthId}/proof`, { method: 'POST', body })
}

export const confirmRent = (leaseId, monthId) => api(`/api/leases/${leaseId}/rent/${monthId}/confirm`, { method: 'POST' })
export const rejectRent = (leaseId, monthId, reason) => api(`/api/leases/${leaseId}/rent/${monthId}/reject`, { method: 'POST', body: { reason } })
export const proofPath = (leaseId, monthId) => `/api/leases/${leaseId}/rent/${monthId}/proof`

// A month from the API, in the same shape as sampleSchedule() rows, so the screens draw both the same way
const isoDay = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null)
export function toRow(m) {
  const paidOn = m.proof ? isoDay(m.proof.paidOn) : null
  return {
    id: m.id,
    month: m.month,
    amount: m.amount,
    due: isoDay(m.dueDate),
    status: m.status === 'proofUploaded' ? 'review' : m.status,
    days: m.daysLate,
    paidOn,
    uploaded: m.proof ? isoDay(m.proof.uploadedAt) : null,
    reference: m.proof ? m.proof.reference : '',
    reason: m.rejectReason || '',
    lateBy: m.paidLate && paidOn ? Math.max(1, Math.round((new Date(paidOn) - new Date(m.dueDate)) / DAY)) : 0,
    receiptId: m.receiptId,
  }
}