// Rent receipts (FR-14): the list on a lease, and one receipt.
// Only the receipt's landlord and tenant can see it; anyone else gets 404.
const express = require('express')
const mongoose = require('mongoose')
const Receipt = require('../models/Receipt')
const requireAuth = require('../middleware/requireAuth')
const { requireLeaseParty } = require('../middleware/membership')
const { notFound } = require('../lib/errors')

// Newest first; two receipts issued at the same moment go by number
const newestFirst = (a, b) => (new Date(b.issuedAt) - new Date(a.issuedAt)) || (b.receiptNo - a.receiptNo)

// GET /api/leases/:id/receipts — both sides of the lease
const byLease = express.Router({ mergeParams: true })
byLease.use(requireAuth, requireLeaseParty())

byLease.get('/', async (req, res) => {
  const list = (await Receipt.find({ leaseId: req.lease._id })).sort(newestFirst)
  res.json({ receipts: list.map((r) => r.toPublic()) })
})

// GET /api/receipts/:id — one receipt
const receipts = express.Router()
receipts.use(requireAuth)

receipts.get('/:id', async (req, res) => {
  const { id } = req.params
  const r = mongoose.isValidObjectId(id) ? await Receipt.findById(id) : null
  const me = String(req.userId)
  if (!r || (String(r.landlordId) !== me && String(r.tenantId) !== me)) throw notFound('Receipt')
  res.json({ receipt: r.toPublic() })
})

module.exports = { byLease, receipts }