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
const { sendInvite, inviteLink } = require('../lib/invites')
const File = require('../models/File')
const contract = require('../lib/contract')
const signing = require('../lib/signature')
const { emitAsync } = require('../lib/events')
const { notify, leaseLink } = require('../lib/notify')
const { ApiError, notFound, forbidden, badRequest } = require('../lib/errors')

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
    // Phone numbers are only ever sent to the two people on this lease (for the WhatsApp buttons)
    landlordPhone: landlord ? landlord.phone : '',
    // Where to send rent, as the landlord set it in Settings
    landlordBank: landlord && (landlord.bankIban || landlord.bankName) ? { iban: landlord.bankIban, name: landlord.bankName } : null,
    landlordAvatar: landlord ? landlord.avatar || '' : '',
    tenantPhone: (tenant && tenant.phone) || lease.tenantPhone || '',
    terms: lease.contract && lease.contract.snapshot ? lease.contract.snapshot : null,
    // Drawn signatures are only sent with the full lease, never in lists
    signatures: lease.contract ? { landlord: lease.contract.landlordSignImage || null, tenant: lease.contract.tenantSignImage || null } : null,
  }
}

async function sendFile(res, lease) {
  if (!lease.contract || !lease.contract.fileId) throw notFound('Contract file')
  const f = await File.findById(lease.contract.fileId)
  if (!f) throw notFound('Contract file')
  res.set({ 'Content-Type': f.mime, 'Content-Disposition': `inline; filename="${f.name.replace(/[^\w.\- ]/g, '_')}"`, 'Cache-Control': 'private, no-store' })
  res.send(Buffer.from(f.data))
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

// GET /api/leases/:id/contract/file — the uploaded contract PDF, for the two parties
leases.get('/:id/contract/file', requireLeaseParty(), async (req, res) => sendFile(res, req.lease))

// POST /api/leases/:id/invite — landlord sends the invite again (new link, old one stops working)
leases.post('/:id/invite', requireLeaseParty(), async (req, res) => {
  if (req.partyRole !== 'landlord') throw notFound('Lease')
  if (req.lease.status !== 'pending') throw new ApiError(409, 'not_pending', 'This invite was already answered')
  const [property, landlord] = await Promise.all([Property.findById(req.lease.propertyId), User.findById(req.userId)])
  const token = await sendInvite(req.lease, property, landlord)
  const invited = await User.findOne({ email: req.lease.tenantEmail })
  if (invited) await notify({ userId: invited._id, role: 'tenant', kind: 'invite_received', lease: req.lease, property, data: { name: landlord.name }, link: `/tenant/invite?lease=${req.lease._id}` })
  res.json({ message: `Invite sent again to ${req.lease.tenantEmail}`, inviteUrl: inviteLink(token) })
})

// POST /api/leases/:id/withdraw — landlord takes back an invite the tenant has not signed yet
leases.post('/:id/withdraw', requireLeaseParty(), async (req, res) => {
  if (req.partyRole !== 'landlord') throw notFound('Lease')
  if (req.lease.status !== 'pending') throw new ApiError(409, 'not_pending', 'Only an invite that is still waiting can be withdrawn')
  req.lease.status = 'withdrawn'
  req.lease.inviteTokenHash = undefined
  req.lease.respondedAt = new Date()
  await req.lease.save()
  res.json({ lease: await details(req.lease) })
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

// GET /api/invites/:token/file — the invited tenant reads the uploaded contract before signing
invites.get('/:token/file', tokenParams, async (req, res) => {
  const { lease } = await findInvite(req)
  await sendFile(res, lease)
})

// POST /api/invites/:token/sign — the tenant signs the contract with their full name (FR-10).
// The lease becomes active only now.
invites.post('/:token/sign',
  tokenParams,
  validate({ body: z.object({
    ...signing.fields,
    agree: z.literal(true, { message: 'Tick the box to sign the contract' }),
    hash: z.string().regex(/^[a-f0-9]{64}$/, 'Reload the page and try again'),
  }) }),
  async (req, res) => {
    const { lease, me } = await findInvite(req)
    if (lease.status !== 'pending') throw new ApiError(409, 'already_answered', 'This invite was already answered')
    // The tenant must be signing the exact contract they were shown
    if (!lease.contract || req.body.hash !== lease.contract.hash) {
      throw new ApiError(409, 'contract_changed', 'The contract has changed. Reload the page to read the latest version.')
    }
    const sig = signing.read(req.body, me.name)
    lease.status = 'active'
    lease.tenantId = me._id
    lease.respondedAt = new Date()
    lease.inviteTokenHash = undefined
    lease.contract.tenantSignedName = me.name
    lease.contract.tenantSignedAt = new Date()
    lease.contract.tenantSignMethod = sig.method
    lease.contract.tenantSignImage = sig.image
    lease.markModified?.('contract')
    await lease.save()
    await emitAsync('lease:accepted', lease) // Shahd's rent module creates the rent months here
    await notify({ userId: lease.landlordId, role: 'landlord', kind: 'invite_accepted', lease, data: { name: me.name }, link: leaseLink(lease, 'landlord') })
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
  const me = await User.findById(req.userId)
  await notify({ userId: lease.landlordId, role: 'landlord', kind: 'invite_declined', lease, data: { name: me ? me.name : '' }, link: leaseLink(lease, 'landlord') })
  res.json({ lease: await details(lease) })
})

module.exports = { leases, invites }
