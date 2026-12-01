// /api/properties — a landlord's properties and the leases on them (FR-07 to FR-09)
const router = require('express').Router()
const { z } = require('zod')
const Property = require('../models/Property')
const Lease = require('../models/Lease')
const User = require('../models/User')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../middleware/validate')
const { requirePropertyOwner } = require('../middleware/membership')
const S = require('../lib/schemas')
const { ApiError, badRequest } = require('../lib/errors')
const { sendInvite } = require('../lib/invites')

router.use(requireAuth)

const propertyBody = z.object({
  name: z.string().trim().min(1, 'Enter a name for the property').max(60),
  address: z.string().trim().min(1, 'Enter the address').max(160),
  type: z.enum(['flat', 'villa', 'studio']).default('flat'),
  bedrooms: z.coerce.number().int().min(0).max(10).default(1),
})

const byNewest = (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
// The lease shown on a property card: the active one, otherwise the newest invite
function currentLease(leases) {
  const live = leases.filter((l) => ['active', 'pending'].includes(l.currentStatus())).sort(byNewest)
  return live.find((l) => l.currentStatus() === 'active') || live[0] || null
}

async function withLease(property) {
  const leases = await Lease.find({ propertyId: property._id })
  const lease = currentLease(leases)
  let tenantName = null
  if (lease && lease.tenantId) tenantName = (await User.findById(lease.tenantId))?.name || null
  return { ...property.toPublic(), lease: lease ? { ...lease.toPublic(), tenantName } : null }
}

// GET /api/properties
router.get('/', async (req, res) => {
  const props = (await Property.find({ landlordId: req.userId })).sort(byNewest)
  res.json({ properties: await Promise.all(props.map(withLease)) })
})

// POST /api/properties
router.post('/', validate({ body: propertyBody }), async (req, res) => {
  const property = await Property.create({ ...req.body, landlordId: req.userId })
  res.status(201).json({ property: await withLease(property) })
})

// GET /api/properties/:id
router.get('/:id', requirePropertyOwner(), async (req, res) => {
  res.json({ property: await withLease(req.property) })
})

// PATCH /api/properties/:id
router.patch('/:id', requirePropertyOwner(), validate({ body: propertyBody.partial().strict() }), async (req, res) => {
  Object.assign(req.property, req.body)
  await req.property.save()
  res.json({ property: await withLease(req.property) })
})

// DELETE /api/properties/:id — only when nobody lives there and no invite is open
router.delete('/:id', requirePropertyOwner(), async (req, res) => {
  const leases = await Lease.find({ propertyId: req.property._id })
  if (leases.some((l) => ['active', 'pending'].includes(l.currentStatus()))) {
    throw new ApiError(409, 'has_lease', 'End or cancel the lease on this property first')
  }
  if (leases.length) throw new ApiError(409, 'has_history', 'This property has lease history and cannot be deleted')
  await req.property.deleteOne()
  res.status(204).end()
})

// GET /api/properties/:id/leases — all leases, newest first
router.get('/:id/leases', requirePropertyOwner(), async (req, res) => {
  const leases = (await Lease.find({ propertyId: req.property._id })).sort(byNewest)
  const out = await Promise.all(leases.map(async (l) => ({
    ...l.toPublic(),
    tenantName: l.tenantId ? (await User.findById(l.tenantId))?.name || null : null,
  })))
  res.json({ leases: out })
})

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date').transform((s) => new Date(`${s}T00:00:00.000Z`))
const leaseBody = z.object({
  tenantEmail: S.email,
  start: isoDate,
  end: isoDate,
  rent: z.coerce.number().positive('Enter the monthly rent').max(100000)
    .refine((v) => Math.abs(Math.round(v * 1000) - v * 1000) < 1e-6, 'Use at most 3 decimal places'),
  dueDay: z.coerce.number().int().min(1, 'Pick a day from 1 to 28').max(28, 'Pick a day from 1 to 28'),
}).refine((b) => b.end > b.start, { path: ['end'], message: 'The end date must be after the start date' })

// POST /api/properties/:id/leases — create a lease and email the invite (FR-08, FR-09)
router.post('/:id/leases', requirePropertyOwner(), validate({ body: leaseBody }), async (req, res) => {
  const landlord = await User.findById(req.userId)
  if (req.body.tenantEmail === landlord.email) {
    throw badRequest('You cannot invite yourself', { tenantEmail: 'Enter your tenant\'s email, not yours' })
  }
  // Only one active or pending lease may cover the same dates
  const others = await Lease.find({ propertyId: req.property._id })
  const clash = others.some((l) => ['active', 'pending'].includes(l.currentStatus()) && l.start < req.body.end && req.body.start < l.end)
  if (clash) throw new ApiError(409, 'lease_overlap', 'Another lease on this property already covers these dates', { start: 'These dates overlap another lease' })

  const lease = new Lease({ ...req.body, propertyId: req.property._id, landlordId: req.userId })
  await sendInvite(lease, req.property, landlord)
  res.status(201).json({ lease: lease.toPublic() })
})

module.exports = router
