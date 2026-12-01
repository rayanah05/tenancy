// /api/leases and /api/invites — the tenant side of a lease (FR-09, FR-10)
const express = require('express')
const { z } = require('zod')
const Lease = require('../models/Lease')
const Property = require('../models/Property')
const User = require('../models/User')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../middleware/validate')
const { requireLeaseParty } = require('../middleware/membership')
const S = require('../lib/schemas')
const oneTime = require('../lib/oneTimeToken')
const { sendInvite } = require('../lib/invites')
const { emitAsync } = require('../lib/events')
const { ApiError, notFound, forbidden } = require('../lib/errors')

const leases = express.Router()
const invites = express.Router()
leases.use(requireAuth)
invites.use(requireAuth)

// Lease, property and the other person's name, as both screens need them
async function details(lease) {
  const [property, landlord, tenant] = await Promise.all([
    Property.findById(lease.propertyId),
    User.findById(lease.landlordId),
    lease.tenantId ? User.findById(lease.tenantId) : null,
  ])
  return {
    ...lease.toPublic(),
    property: property ? property.toPublic() : null,
    landlordName: landlord ? landlord.name : null,
    tenantName: tenant ? tenant.name : null,
  }
}

// GET /api/leases/mine — leases where I am the tenant, plus invites sent to my email
leases.get('/mine', async (req, res) => {
  const me = await User.findById(req.userId)
  const mine = await Lease.find({ $or: [{ tenantId: req.userId }, { tenantEmail: me.email, status: 'pending' }] })
  const list = await Promise.all(mine.sort((a, b) => b.start - a.start).map(details))
  res.json({ leases: list })
})

// GET /api/leases/:id — either party
leases.get('/:id', requireLeaseParty(), async (req, res) => {
  res.json({ lease: await details(req.lease), role: req.partyRole })
})

// POST /api/leases/:id/invite — landlord sends the invite again (new link, old one stops working)
leases.post('/:id/invite', requireLeaseParty(), async (req, res) => {
  if (req.partyRole !== 'landlord') throw notFound('Lease')
  if (req.lease.status !== 'pending') throw new ApiError(409, 'not_pending', 'This invite was already answered')
  const [property, landlord] = await Promise.all([Property.findById(req.lease.propertyId), User.findById(req.userId)])
  await sendInvite(req.lease, property, landlord)
  res.json({ message: `Invite sent again to ${req.lease.tenantEmail}` })
})

// An invite is found by the token in the emailed link, or by the lease id when the tenant opens it
// from their home screen. Either way, only the invited email may see or answer it.
const tokenParams = validate({ params: z.object({ token: z.union([S.token, z.string().regex(/^[a-f0-9]{24}$/, 'This link is not valid')]) }) })
async function findInvite(req) {
  const key = req.params.token
  const lease = key.length === 64
    ? await Lease.findOne({ inviteTokenHash: oneTime.hash(key) })
    : await Lease.findOne({ _id: key, status: 'pending' })
  if (!lease) throw notFound('Invite')
  const me = await User.findById(req.userId)
  if (!me || me.email !== lease.tenantEmail) {
    throw forbidden(`This invite was sent to another email address. Log in with the invited email to answer it.`)
  }
  return { lease, me }
}

// GET /api/invites/:token
invites.get('/:token', tokenParams, async (req, res) => {
  const { lease } = await findInvite(req)
  res.json({ lease: await details(lease) })
})

// POST /api/invites/:token/accept
invites.post('/:token/accept', tokenParams, async (req, res) => {
  const { lease, me } = await findInvite(req)
  if (lease.status !== 'pending') throw new ApiError(409, 'already_answered', 'This invite was already answered')
  lease.status = 'active'
  lease.tenantId = me._id
  lease.respondedAt = new Date()
  lease.inviteTokenHash = undefined
  await lease.save()
  await emitAsync('lease:accepted', lease) // Shahd's rent module creates the rent months here
  res.json({ lease: await details(lease) })
})

// POST /api/invites/:token/decline
invites.post('/:token/decline', tokenParams, async (req, res) => {
  const { lease } = await findInvite(req)
  if (lease.status !== 'pending') throw new ApiError(409, 'already_answered', 'This invite was already answered')
  lease.status = 'declined'
  lease.respondedAt = new Date()
  lease.inviteTokenHash = undefined
  await lease.save()
  res.json({ lease: await details(lease) })
})

module.exports = { leases, invites }
