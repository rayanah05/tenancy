// Ownership checks shared by both halves of the API.
// They answer 404 (not 403) to strangers, so nobody can tell whether a property or lease exists.
const mongoose = require('mongoose')
const { notFound } = require('../lib/errors')

const validId = (id) => mongoose.isValidObjectId(id)

// requirePropertyOwner('id') -> req.property is the property, only if the logged-in user owns it
function requirePropertyOwner(param = 'id') {
  return async (req, _res, next) => {
    const Property = require('../models/Property')
    const id = req.params[param]
    if (!validId(id)) return next(notFound('Property'))
    const property = await Property.findOne({ _id: id, landlordId: req.userId })
    if (!property) return next(notFound('Property'))
    req.property = property
    next()
  }
}

// requireLeaseParty('id') -> req.lease and req.partyRole ('landlord' | 'tenant')
function requireLeaseParty(param = 'id') {
  return async (req, _res, next) => {
    const Lease = require('../models/Lease')
    const id = req.params[param]
    if (!validId(id)) return next(notFound('Lease'))
    const lease = await Lease.findById(id)
    if (!lease) return next(notFound('Lease'))
    const uid = String(req.userId)
    if (String(lease.landlordId) === uid) req.partyRole = 'landlord'
    else if (lease.tenantId && String(lease.tenantId) === uid) req.partyRole = 'tenant'
    else return next(notFound('Lease'))
    req.lease = lease
    next()
  }
}

module.exports = { requirePropertyOwner, requireLeaseParty }
