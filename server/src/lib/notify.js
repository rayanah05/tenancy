// Creates an in-app notification. It never throws: a failed notification must not undo the action that caused it.
const Notification = require('../models/Notification')
const Property = require('../models/Property')

async function notify({ userId, role, kind, lease, property, data = {}, link = '' }) {
  if (!userId) return null
  try {
    const prop = property || (lease && lease.propertyId ? await Property.findById(lease.propertyId) : null)
    return await Notification.create({
      userId, role, kind, data, link,
      leaseId: lease ? lease._id : undefined,
      propertyId: prop ? prop._id : undefined,
      propertyName: prop ? prop.name : '',
    })
  } catch (err) {
    console.error('Could not save a notification:', err.message)
    return null
  }
}

// Where each side goes to see a lease
const leaseLink = (lease, role) => (role === 'landlord' ? `/landlord/properties/${lease.propertyId}/leases` : '/tenant/lease')

module.exports = { notify, leaseLink }
