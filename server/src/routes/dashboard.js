// /api/dashboard — numbers for the two home screens (FR-11)
const router = require('express').Router()
const Property = require('../models/Property')
const Lease = require('../models/Lease')
const User = require('../models/User')
const requireAuth = require('../middleware/requireAuth')
const { addContributor, collect } = require('../lib/dashboard')

router.use(requireAuth)

// Rayana's numbers: properties, leases, invites. Rent and request numbers are added by Shahd's modules.
addContributor('landlord', async ({ userId }) => {
  const [properties, leases] = await Promise.all([Property.find({ landlordId: userId }), Lease.find({ landlordId: userId })])
  const status = (l) => l.currentStatus()
  return {
    properties: properties.length,
    activeLeases: leases.filter((l) => status(l) === 'active').length,
    pendingInvites: leases.filter((l) => status(l) === 'pending').length,
    vacant: properties.filter((p) => !leases.some((l) => String(l.propertyId) === String(p._id) && ['active', 'pending'].includes(status(l)))).length,
  }
})

addContributor('tenant', async ({ userId }) => {
  const me = await User.findById(userId)
  const leases = await Lease.find({ $or: [{ tenantId: userId }, { tenantEmail: me.email, status: 'pending' }] })
  const active = leases.find((l) => l.currentStatus() === 'active')
  return {
    activeLeaseId: active ? String(active._id) : null,
    pendingInvites: leases.filter((l) => l.status === 'pending').length,
  }
})

router.get('/landlord', async (req, res) => res.json(await collect('landlord', { userId: req.userId })))
router.get('/tenant', async (req, res) => res.json(await collect('tenant', { userId: req.userId })))

module.exports = router
