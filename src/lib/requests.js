// Repair requests from the API (live mode). In prototype mode the screens use the sample list in data/mock.js.
import { api } from './api'
import { fmtDate } from './tenant'

// Requests on a lease, newest first
export const listRequests = (leaseId) => api(`/api/leases/${leaseId}/requests`).then((d) => d.requests)

// One request with its history: { request, role }
export const getRequest = (id) => api(`/api/requests/${id}`)

// The tenant sends a request with its photo (the file itself, in blob)
export function sendRequest(leaseId, { title, category, description, blob }) {
  const body = new FormData()
  body.append('title', title)
  body.append('category', category)
  body.append('description', description || '')
  body.append('photo', blob)
  return api(`/api/leases/${leaseId}/requests`, { method: 'POST', body })
}

// The landlord changes the status and/or replies
export const updateRequest = (id, body) => api(`/api/requests/${id}`, { method: 'PATCH', body })

export const photoPath = (id) => `/api/requests/${id}/photo`

// A request from the API, in the same shape as the sample requests, plus a date for each progress step
export function toRequest(r, lang) {
  const at = (status) => {
    const h = (r.history || []).find((x) => x.status === status)
    return h ? fmtDate(h.at, lang) : ''
  }
  const fixed = at('fixed')
  const working = at('inProgress') || fixed
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    status: r.status,
    description: r.description,
    reply: r.reply || '',
    by: r.history?.[0]?.name || '',
    date: fmtDate(r.createdAt, lang),
    // Submitted, accepted, in progress, fixed. A step the landlord skipped takes the date of the next one.
    stepDates: [fmtDate(r.createdAt, lang), at('accepted') || working, working, fixed],
  }
}
