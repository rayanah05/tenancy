// Extra home-screen data (FR-11): this month's rent, what needs the landlord, leases ending soon,
// and the tenant's on-time record. Added to /api/dashboard with addContributor, like rent and repairs.
// Also leaseExtras(): the rent status and open repairs shown on a landlord's property card.
const RentMonth = require('../models/RentMonth')
const Request = require('../models/Request')
const Lease = require('../models/Lease')
const Property = require('../models/Property')
const clock = require('./clock')
const { addContributor } = require('./dashboard')

const DAY = 24 * 60 * 60 * 1000
const ENDING_SOON_DAYS = 60
const round = (n) => Math.round(n * 1000) / 1000 // BHD has 3 decimals (fils)
const sum = (list) => round(list.reduce((s, m) => s + m.amount, 0))

// Property names by id, for the rows on the home screen
async function propertyNames(ids) {
  const unique = [...new Set(ids.map(String))]
  if (!unique.length) return () => ''
  const props = await Property.find({ _id: { $in: unique } })
  const map = Object.fromEntries(props.map((p) => [String(p._id), p.name]))
  return (id) => map[String(id)] || ''
}

// Active leases that end within the next 60 days
function endingSoon(leases, now, nameOf, linkOf) {
  return leases
    .filter((l) => l.currentStatus() === 'active')
    .map((l) => ({ l, days: Math.ceil((new Date(l.end).getTime() - now) / DAY) }))
    .filter(({ days }) => days >= 0 && days <= ENDING_SOON_DAYS)
    .sort((a, b) => a.days - b.days)
    .map(({ l, days }) => ({ leaseId: String(l._id), propertyId: String(l.propertyId), property: nameOf(l.propertyId), end: l.end, days, link: linkOf(l) }))
}

addContributor('landlord', async ({ userId }) => {
  const now = clock.now()
  const thisMonth = new Date(now).toISOString().slice(0, 7)
  const [months, requests, leases] = await Promise.all([
    RentMonth.find({ landlordId: userId }),
    Request.find({ landlordId: userId, status: 'new' }),
    Lease.find({ landlordId: userId }),
  ])
  const nameOf = await propertyNames([...months, ...requests, ...leases].map((x) => x.propertyId))
  const rentLink = (pid) => `/landlord/properties/${pid}/rent`
  const current = months.filter((m) => m.month === thisMonth)

  // Needs your action: proof to review first, then late rent, then new repair requests
  const actions = [
    ...months.filter((m) => m.status === 'proofUploaded')
      .map((m) => ({ kind: 'proof', propertyId: String(m.propertyId), property: nameOf(m.propertyId), month: m.month, link: rentLink(m.propertyId) })),
    ...months.filter((m) => m.currentStatus(now) === 'late')
      .map((m) => ({ kind: 'late', propertyId: String(m.propertyId), property: nameOf(m.propertyId), month: m.month, days: m.toPublic(now).daysLate, link: rentLink(m.propertyId) })),
    ...requests.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => ({ kind: 'request', propertyId: String(r.propertyId), property: nameOf(r.propertyId), title: r.title, link: `/landlord/properties/${r.propertyId}/requests/${r._id}` })),
  ]

  return {
    thisMonth: {
      month: thisMonth,
      expected: sum(current),
      collected: sum(current.filter((m) => m.status === 'paid')),
      unpaid: current.filter((m) => m.status !== 'paid')
        .map((m) => ({ propertyId: String(m.propertyId), property: nameOf(m.propertyId), status: m.currentStatus(now), link: rentLink(m.propertyId) })),
    },
    actions,
    endingSoon: endingSoon(leases, now, nameOf, (l) => `/landlord/properties/${l.propertyId}/leases`),
  }
})

addContributor('tenant', async ({ userId }) => {
  const now = clock.now()
  const [months, leases] = await Promise.all([RentMonth.find({ tenantId: userId }), Lease.find({ tenantId: userId })])
  const nameOf = await propertyNames(leases.map((l) => l.propertyId))
  const paid = months.filter((m) => m.status === 'paid')
  return {
    onTime: { paid: paid.length, onTime: paid.filter((m) => !m.paidLate).length },
    endingSoon: endingSoon(leases, now, nameOf, () => '/tenant/lease'),
  }
})

// The rent status and open repairs of one lease, for the landlord's property card.
// The worst rent state wins, so a problem shows first: late, then proof waiting, then rejected,
// then this month's rent (paid or due). No months yet: no rent status, the card shows the lease state.
async function leaseExtras(leaseId, now = clock.now()) {
  const [months, requests] = await Promise.all([RentMonth.find({ leaseId }), Request.find({ leaseId })])
  const states = months.map((m) => m.currentStatus(now))
  const current = months.find((m) => m.month === new Date(now).toISOString().slice(0, 7))
  let rentStatus
  if (states.includes('late')) rentStatus = 'late'
  else if (states.includes('proofUploaded')) rentStatus = 'proofUploaded'
  else if (states.includes('rejected')) rentStatus = 'rejected'
  else if (current) rentStatus = current.status === 'paid' ? 'paid' : 'due'
  return { rentStatus, openRequests: requests.filter((r) => r.status !== 'fixed').length }
}

module.exports = { leaseExtras }
