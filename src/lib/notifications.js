// Notifications from the API (FR-20), shaped the way the notifications page draws them
import { api } from './api'

// Icon, and the quick button, for each kind of notification
const LOOK = {
  invite_received: ['key', 'open'],
  invite_accepted: ['check', 'open'],
  invite_declined: ['bell'],
  ending_requested: ['bell', 'review'],
  ending_answered: ['bell', 'open'],
  ending_withdrawn: ['bell'],
  ending_notice: ['bell', 'open'],
  rent_due: ['bell', 'pay'],
  rent_proof_uploaded: ['receipt', 'review'],
  rent_confirmed: ['check'],
  rent_rejected: ['receipt', 'open'],
  request_new: ['wrench', 'open'],
  request_updated: ['wrench', 'open'],
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

// "today" / "yesterday" / "earlier", and a short time for the row
function when(iso, lang) {
  const d = new Date(iso)
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000)
  if (days <= 0) return { day: 'today', time: d.toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }) }
  if (days === 1) return { day: 'yesterday', time: 'yesterday' }
  return { day: 'earlier', time: d.toLocaleDateString(lang, { day: 'numeric', month: 'short' }) }
}

// A date sent as YYYY-MM-DD reads as "1 Feb 2027"
const niceDate = (s, lang) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? new Date(`${s}T00:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) : s)

// A month sent as YYYY-MM reads as "November 2026"
const niceMonth = (s, lang) => (/^\d{4}-\d{2}$/.test(s || '') ? new Date(`${s}-01T00:00:00`).toLocaleDateString(lang, { month: 'long', year: 'numeric' }) : s)

export function shape(n, lang) {
  const [icon, action] = LOOK[n.kind] || ['bell']
  const text = n.kind === 'ending_answered' ? `ending_${n.data.action}` : n.kind
  return {
    key: n.id, role: n.role, to: n.link || (n.role === 'landlord' ? '/landlord' : '/tenant'), icon, action,
    text, values: { ...n.data, date: niceDate(n.data.date, lang), month: niceMonth(n.data.month, lang) }, property: n.propertyName, read: n.read,
    ...when(n.createdAt, lang),
  }
}

export const listNotifications = () => api('/api/notifications')
export const markNotificationRead = (id) => api(`/api/notifications/${id}/read`, { method: 'POST' })
export const markAllNotificationsRead = (role) => api('/api/notifications/read-all', { method: 'POST', body: role ? { role } : {} })