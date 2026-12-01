// Turns API objects into the shape the screens already use
const iso = (d) => (d ? String(d).slice(0, 10) : '')

// Badge on a property: the lease state until rent tracking adds Paid / Pending / Late
export function propertyStatus(lease) {
  if (!lease) return 'vacant'
  if (lease.status === 'pending') return 'inviteSent'
  return lease.rentStatus || lease.status
}

export function adaptProperty(p) {
  const l = p.lease
  return {
    id: p.id, name: p.name, area: p.address, address: p.address, type: p.type, bedrooms: p.bedrooms,
    tenant: l?.tenantName || null, tenantEmail: l?.tenantEmail || '', rent: l?.rent ?? null, dueDay: l?.dueDay ?? null,
    start: iso(l?.start), end: iso(l?.end), status: propertyStatus(l), lease: l, openRequests: l?.openRequests ?? 0,
  }
}

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

export function adaptUser(u) {
  return { ...u, first: u.name.split(/\s+/)[0], initials: initials(u.name), roles: ['landlord', 'tenant'] }
}
