// Repair requests (FR-16 to FR-18). Only the two people on the lease can see them; anyone else gets 404.
const express = require('express')
const mongoose = require('mongoose')
const { z } = require('zod')
const Request = require('../models/Request')
const File = require('../models/File')
const User = require('../models/User')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../middleware/validate')
const upload = require('../middleware/upload')
const { requireLeaseParty } = require('../middleware/membership')
const { notify } = require('../lib/notify')
const { ApiError, notFound, badRequest } = require('../lib/errors')
const clock = require('../lib/clock')
const { addContributor } = require('../lib/dashboard')

const newestFirst = (a, b) => new Date(b.createdAt) - new Date(a.createdAt)

// The same lists as in models/Request.js (the in-memory test models don't carry extra exports)
const CATEGORIES = ['plumbing', 'electrical', 'ac', 'appliance', 'other']
const STATUSES = ['new', 'accepted', 'inProgress', 'fixed']

// /api/leases/:id/requests — the requests on one lease
const byLease = express.Router({ mergeParams: true })
byLease.use(requireAuth, requireLeaseParty())

const newBody = z.object({
  title: z.string({ message: 'Enter a title' }).trim().min(1, 'Enter a title').max(80, 'Use at most 80 characters'),
  category: z.enum(CATEGORIES, { message: 'Pick a category' }),
  description: z.string().trim().max(1000, 'Use at most 1000 characters').optional().default(''),
})

// POST /api/leases/:id/requests — the tenant opens a request, with a required photo
byLease.post('/',
  upload.single('photo', [upload.PNG, upload.JPEG]),
  validate({ body: newBody }),
  async (req, res) => {
    if (req.partyRole !== 'tenant') throw notFound('Lease')
    if (req.lease.currentStatus() !== 'active') throw new ApiError(409, 'lease_not_active', 'Repair requests can only be sent on an active lease')
    if (!req.file) throw badRequest('Add a photo of the problem', { photo: 'Add a photo of the problem' })

    const f = req.file
    const photo = await File.create({ ownerId: req.userId, name: f.originalname.slice(0, 120), mime: f.mimetype, size: f.size, sha256: f.sha256, data: f.buffer })
    const me = await User.findById(req.userId)
    const r = await Request.create({
      leaseId: req.lease._id, propertyId: req.lease.propertyId, landlordId: req.lease.landlordId, tenantId: req.userId,
      ...req.body, photoFileId: photo._id, status: 'new',
      history: [{ by: 'tenant', name: me.name, status: 'new', text: '', at: new Date(clock.now()) }],
    })

    await notify({
      userId: req.lease.landlordId, role: 'landlord', kind: 'request_new', lease: req.lease,
      data: { title: r.title, name: me.name },
      link: `/landlord/properties/${req.lease.propertyId}/requests/${r._id}`,
    })
    res.status(201).json({ request: r.toPublic(true) })
  })

// GET /api/leases/:id/requests?status= — both sides, newest first
const listQuery = z.object({ status: z.enum(STATUSES).optional() })

byLease.get('/', validate({ query: listQuery }), async (req, res) => {
  const { status } = req.valid.query
  const q = status ? { leaseId: req.lease._id, status } : { leaseId: req.lease._id }
  const list = (await Request.find(q)).sort(newestFirst)
  res.json({ requests: list.map((r) => r.toPublic()) })
})

// /api/requests/:id — one request, opened by its own id
const requests = express.Router()
requests.use(requireAuth)

// Loads the request and sets req.partyRole; anyone not on it gets 404
async function findRequest(req) {
  const { id } = req.params
  const r = mongoose.isValidObjectId(id) ? await Request.findById(id) : null
  const me = String(req.userId)
  if (r && String(r.landlordId) === me) req.partyRole = 'landlord'
  else if (r && String(r.tenantId) === me) req.partyRole = 'tenant'
  else throw notFound('Request')
  return r
}

// GET /api/requests/:id — both sides, with the history
requests.get('/:id', async (req, res) => {
  const r = await findRequest(req)
  res.json({ request: r.toPublic(true), role: req.partyRole })
})

// GET /api/requests/:id/photo — both sides
requests.get('/:id/photo', async (req, res) => {
  const r = await findRequest(req)
  const f = await File.findById(r.photoFileId)
  if (!f) throw notFound('Photo')
  res.set({ 'Content-Type': f.mime, 'Content-Disposition': `inline; filename="${f.name.replace(/[^\w.\- ]/g, '_')}"`, 'Cache-Control': 'private, no-store' })
  res.send(Buffer.from(f.data))
})

// PATCH /api/requests/:id — the landlord changes the status and/or replies; the tenant is told
const updateBody = z.object({
  status: z.enum(STATUSES, { message: 'Pick a status' }).optional(),
  reply: z.string().trim().max(500, 'Use at most 500 characters').optional().default(''),
}).refine((b) => b.status || b.reply, { message: 'Change the status or write a reply', path: ['reply'] })

requests.patch('/:id', validate({ body: updateBody }), async (req, res) => {
  const r = await findRequest(req)
  if (req.partyRole !== 'landlord') throw notFound('Request')
  const me = await User.findById(req.userId)
  if (req.body.status) r.status = req.body.status
  r.history = [...(r.history || []), { by: 'landlord', name: me.name, status: r.status, text: req.body.reply, at: new Date(clock.now()) }]
  await r.save()

  await notify({
    userId: r.tenantId, role: 'tenant', kind: 'request_updated', lease: { _id: r.leaseId, propertyId: r.propertyId },
    data: { title: r.title, status: r.status },
    link: `/tenant/lease/requests/${r._id}`,
  })
  res.json({ request: r.toPublic(true) })
})

// Home-screen numbers (FR-11): repairs not fixed yet
const openCount = async (q) => (await Request.find(q)).filter((r) => r.status !== 'fixed').length
addContributor('landlord', async ({ userId }) => ({ openRequests: await openCount({ landlordId: userId }) }))
addContributor('tenant', async ({ userId }) => ({ openRequests: await openCount({ tenantId: userId }) }))

module.exports = { byLease, requests }