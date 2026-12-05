// GET /api/verify/:leaseId/:hash — public check behind the QR code on a printed contract.
// Needs the full 64-character fingerprint, so only someone holding the contract can ask.
// Answers whether that exact contract was signed by both sides, and when. Nothing else.
const express = require('express')
const { z } = require('zod')
const Lease = require('../models/Lease')
const Property = require('../models/Property')
const User = require('../models/User')
const validate = require('../middleware/validate')

const router = express.Router()

router.get('/:leaseId/:hash',
  validate({ params: z.object({ leaseId: z.string().min(1).max(40), hash: z.string().regex(/^[a-f0-9]{64}$/) }) }),
  async (req, res) => {
    const { leaseId, hash } = req.params
    const lease = await Lease.findById(leaseId).catch(() => null)
    const c = lease && lease.contract
    if (!c || c.hash !== hash) return res.json({ valid: false })
    const [property, landlord, tenant] = await Promise.all([
      Property.findById(lease.propertyId), User.findById(lease.landlordId), lease.tenantId ? User.findById(lease.tenantId) : null,
    ])
    res.set('Cache-Control', 'no-store')
    res.json({
      valid: Boolean(c.landlordSignedAt && c.tenantSignedAt),
      propertyName: property ? property.name : null,
      landlordName: landlord ? landlord.name : null,
      tenantName: tenant ? tenant.name : null,
      landlordSignedAt: c.landlordSignedAt || null,
      tenantSignedAt: c.tenantSignedAt || null,
      start: lease.start, end: lease.end,
      status: lease.currentStatus(),
    })
  })

module.exports = router
