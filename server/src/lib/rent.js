// Rent months (FR-12): one row per month of a lease, created when the tenant signs.
const { bus } = require('./events')
const RentMonth = require('../models/RentMonth')
const Lease = require('../models/Lease')
const Notification = require('../models/Notification')
const { notify } = require('./notify')
const clock = require('./clock')
const { addContributor } = require('./dashboard')

const DAY = 24 * 60 * 60 * 1000

// '2027-01' for a date, in UTC
const monthKey = (d) => d.toISOString().slice(0, 7)

// Every month from the lease start to its end, as 'YYYY-MM'
function leaseMonths(start, end) {
  const out = []
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1))
  while (d <= last) {
    out.push(monthKey(d))
    d.setUTCMonth(d.getUTCMonth() + 1)
  }
  return out
}

// The due date of a month. dueDay is 1 to 28, so it exists in every month.
function dueDateOf(month, dueDay) {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, dueDay))
}

async function createMonths(lease) {
  for (const month of leaseMonths(new Date(lease.start), new Date(lease.end))) {
    // Skip months that already exist, so running twice adds nothing
    if (await RentMonth.findOne({ leaseId: lease._id, month })) continue
    await RentMonth.create({
      leaseId: lease._id,
      propertyId: lease.propertyId,
      landlordId: lease.landlordId,
      tenantId: lease.tenantId,
      month,
      dueDate: dueDateOf(month, lease.dueDay),
      amount: lease.rent,
    })
  }
}

bus.on('lease:accepted', createMonths)

// Leases signed before rent months existed have none. The first time anyone looks at rent for an
// active lease with no months, make them, so these leases work like new ones.
async function ensureMonths(lease) {
  if (!lease || lease.status !== 'active' || !lease.tenantId) return
  if (await RentMonth.exists({ leaseId: lease._id })) return
  await createMonths(lease)
}

// The same for every active lease of one person (used by the home screens)
async function ensureMonthsFor(filter) {
  for (const lease of await Lease.find({ ...filter, status: 'active' })) await ensureMonths(lease)
}

// Ending early: remove unpaid months that fall due after the new end date.
// Paid months and months with proof waiting are kept.
async function removeMonthsAfter({ lease, end }) {
  const last = new Date(end)
  const months = await RentMonth.find({ leaseId: lease._id })
  for (const m of months) {
    const unpaid = ['due', 'rejected'].includes(m.status)
    if (unpaid && new Date(m.dueDate) > last) await m.deleteOne()
  }
}

bus.on('lease:ended', removeMonthsAfter)

// rent_due (FR-20): there is no scheduler on the free plan, so the reminder is made when the
// tenant opens their notifications or dashboard. Each unpaid month due within 3 days gets one, once.
async function remindDue(userId, now = clock.now()) {
  const open = await RentMonth.find({ tenantId: userId, status: 'due' })
  const soon = open.filter((m) => {
    const due = new Date(m.dueDate).getTime()
    return due + DAY > now && due - now <= 3 * DAY // not late yet, and at most 3 days away
  })
  if (!soon.length) return
  const sent = await Notification.find({ userId, kind: 'rent_due' })
  for (const m of soon) {
    if (sent.some((n) => n.data && n.data.monthId === String(m._id))) continue
    const lease = await Lease.findById(m.leaseId)
    await notify({
      userId, role: 'tenant', kind: 'rent_due', lease,
      data: { monthId: String(m._id), month: m.month, amount: m.amount, date: new Date(m.dueDate).toISOString().slice(0, 10) },
      link: '/tenant/lease/pay',
    })
  }
}

// Home-screen numbers (FR-11)
const round = (n) => Math.round(n * 1000) / 1000 // BHD has 3 decimals (fils)

addContributor('landlord', async ({ userId }) => {
  await ensureMonthsFor({ landlordId: userId })
  const now = clock.now()
  const thisMonth = new Date(now).toISOString().slice(0, 7)
  const months = await RentMonth.find({ landlordId: userId })
  return {
    rentToReview: months.filter((m) => m.status === 'proofUploaded').length,
    lateMonths: months.filter((m) => m.currentStatus(now) === 'late').length,
    // Rent confirmed during this calendar month
    collectedThisMonth: round(months
      .filter((m) => m.status === 'paid' && m.reviewedAt && new Date(m.reviewedAt).toISOString().slice(0, 7) === thisMonth)
      .reduce((sum, m) => sum + m.amount, 0)),
  }
})

addContributor('tenant', async ({ userId }) => {
  // Opening the dashboard also makes any 'rent due soon' reminders; a failure must not stop the dashboard
  await ensureMonthsFor({ tenantId: userId })
  await remindDue(userId).catch((err) => console.error('Could not make rent reminders:', err.message))
  const now = clock.now()
  // The oldest month not paid yet (it may have proof waiting)
  const next = (await RentMonth.find({ tenantId: userId }))
    .filter((m) => m.status !== 'paid')
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0]
  return {
    nextDue: next ? next.dueDate : null,
    nextAmount: next ? next.amount : null,
    nextStatus: next ? next.currentStatus(now) : null,
  }
})

module.exports = { leaseMonths, dueDateOf, createMonths, ensureMonths, removeMonthsAfter, remindDue }