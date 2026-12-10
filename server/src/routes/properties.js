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
const { sendInvite, inviteLink } = require('../lib/invites')
const { notify } = require('../lib/notify')
const File = require('../models/File')
const upload = require('../middleware/upload')
const contract = require('../lib/contract')
const signing = require('../lib/signature')
const { leaseExtras } = require('../lib/home')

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
  let tenant = null
  if (lease && lease.tenantId) tenant = await User.findById(lease.tenantId)
  // Shahd's rent and repairs: the rent status and open repairs, for an active lease
  const extras = lease && lease.currentStatus() === 'active' ? await leaseExtras(lease._id) : {}
  return { ...property.toPublic(), lease: lease ? { ...lease.toPublic(), tenantName: tenant?.name || null, tenantPhone: tenant?.phone || lease.tenantPhone || '', ...extras } : null }
}

// GET /api/properties
router.get('/', async (req, res) => {
  const props = (await Property.find({ landlordId: req.userId })).sort(byNewest)
  res.json({ properties: await Promise.all(props.map(withLease)) })
})

// The same landlord cannot add the same home twice (same name and address, ignoring case and spaces)
const key = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase()
async function rejectDuplicate(landlordId, { name, address }, exceptId) {
  const mine = await Property.find({ landlordId })
  const twin = mine.find((p) => String(p._id) !== String(exceptId) && key(p.name) === key(name) && key(p.address) === key(address))
  if (twin) {
    throw new ApiError(409, 'duplicate_property', `You already have ${twin.name} at this address`,
      { name: `You already have ${twin.name} at this address` })
  }
}

// POST /api/properties
router.post('/', validate({ body: propertyBody }), async (req, res) => {
  await rejectDuplicate(req.userId, req.body)
  const property = await Property.create({ ...req.body, landlordId: req.userId })
  res.status(201).json({ property: await withLease(property) })
})

// GET /api/properties/:id
router.get('/:id', requirePropertyOwner(), async (req, res) => {
  res.json({ property: await withLease(req.property) })
})

// PATCH /api/properties/:id
router.patch('/:id', requirePropertyOwner(), validate({ body: propertyBody.partial().strict() }), async (req, res) => {
  await rejectDuplicate(req.userId, { name: req.body.name ?? req.property.name, address: req.body.address ?? req.property.address }, req.property._id)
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
    tenantPhone: l.tenantPhone || '',
    tenantName: l.tenantId ? (await User.findById(l.tenantId))?.name || null : null,
  })))
  res.json({ leases: out })
})

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date').transform((s) => new Date(`${s}T00:00:00.000Z`))
const leaseBody = z.object({
  tenantEmail: S.email,
  tenantPhone: z.string().trim().regex(/^\+?[0-9 ]{0,20}$/, 'Enter a valid phone number').optional().default(''),
  start: isoDate,
  end: isoDate,
  rent: z.coerce.number().positive('Enter the monthly rent').max(100000)
    .refine((v) => Math.abs(Math.round(v * 1000) - v * 1000) < 1e-6, 'Use at most 3 decimal places'),
  dueDay: z.coerce.number().int().min(1, 'Pick a day from 1 to 28').max(28, 'Pick a day from 1 to 28'),
  contractKind: z.enum(['standard', 'upload']).default('standard'),
  terms: z.string().trim().max(3000, 'Use at most 3000 characters').optional().default(''),
  ...signing.fields,
  agree: z.union([z.literal(true), z.literal('true')], { message: 'Tick the box to sign the contract' }),
}).refine((b) => b.end > b.start, { path: ['end'], message: 'The end date must be after the start date' })

// POST /api/properties/:id/leases — the landlord fills in the lease, signs the contract and invites the
// tenant (FR-08, FR-09). Sent as a form (multipart) so a PDF contract can come with it.
router.post('/:id/leases', requirePropertyOwner(), upload.single('contractFile', ['application/pdf']), validate({ body: leaseBody }), async (req, res) => {
  const landlord = await User.findById(req.userId)
  const b = req.body
  if (b.tenantEmail === landlord.email) {
    throw badRequest('You cannot invite yourself', { tenantEmail: 'Enter your tenant\'s email, not yours' })
  }
  const sig = signing.read(b, landlord.name)
  if (b.contractKind === 'upload' && !req.file) throw badRequest('Attach the contract PDF', { contractFile: 'Attach the contract PDF' })

  // No duplicates: one open invite per property at a time, and no overlapping active leases
  const others = await Lease.find({ propertyId: req.property._id })
  if (others.some((l) => l.currentStatus() === 'pending')) {
    throw new ApiError(409, 'invite_open', 'This property already has an invite waiting. Withdraw it before sending a new one.')
  }
  const clash = others.some((l) => l.currentStatus() === 'active' && l.start < b.end && b.start < l.end)
  if (clash) throw new ApiError(409, 'lease_overlap', 'Another lease on this property already covers these dates', { start: 'These dates overlap another lease' })

  let file = null
  if (b.contractKind === 'upload') {
    const f = req.file
    file = await File.create({ ownerId: req.userId, name: f.originalname.slice(0, 120), mime: f.mimetype, size: f.size, sha256: f.sha256, data: f.buffer })
  }
  const lease = new Lease({
    propertyId: req.property._id, landlordId: req.userId,
    tenantEmail: b.tenantEmail, tenantPhone: b.tenantPhone, start: b.start, end: b.end, rent: b.rent, dueDay: b.dueDay,
  })
  const snap = contract.snapshot({ lease, property: req.property, landlord, kind: b.contractKind, terms: b.terms, file })
  lease.contract = { snapshot: snap, hash: contract.fingerprint(snap), fileId: file ? file._id : undefined,
    landlordSignedName: landlord.name, landlordSignedAt: new Date(), landlordSignMethod: sig.method, landlordSignImage: sig.image }
  const token = await sendInvite(lease, req.property, landlord)
  const invited = await User.findOne({ email: b.tenantEmail })
  if (invited) await notify({ userId: invited._id, role: 'tenant', kind: 'invite_received', lease, property: req.property, data: { name: landlord.name }, link: `/tenant/invite?lease=${lease._id}` })
  res.status(201).json({ lease: lease.toPublic(), inviteUrl: inviteLink(token) })
})

module.exports = router
