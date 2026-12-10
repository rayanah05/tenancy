// Tenant data: from the API, or from the sample data in prototype mode
import { api, apiEnabled } from './api'

export async function myLeases() {
  if (!apiEnabled) return null
  const { leases } = await api('/api/leases/mine')
  return {
    // The lease running today; otherwise the next one that starts
    active: leases.filter((l) => l.status === 'active').sort((a, b) => new Date(a.start) - new Date(b.start))
      .reduce((pick, l) => (new Date(l.start) <= new Date() ? l : pick || l), null),
    invites: leases.filter((l) => l.status === 'pending'),
  }
}

// Next due date: the due day in this month, or next month if it has passed
export function nextDue(lease, now = new Date()) {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), lease.dueDay))
  if (d < new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))) d.setUTCMonth(d.getUTCMonth() + 1)
  return d
}

// Some browsers write September as "Sept"; the rest of the app uses "Sep"
export const fmtDate = (d, lang = 'en') => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-BH' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/\bSept\b/, 'Sep')
export const fmtPeriod = (a, b) => [a, b].map((d) => new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })).join(' – ')