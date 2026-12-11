// Creates an in-app notification. It never throws: a failed notification must not undo the action that caused it.
// A few kinds are also emailed (see noticeEmails.js), when the user keeps email reminders on.
const Notification = require('../models/Notification')
const Property = require('../models/Property')
const User = require('../models/User')
const { send } = require('./mailer')
const { noticeEmail, EMAIL_KINDS } = require('./noticeEmails')

async function notify({ userId, role, kind, lease, property, data = {}, link = '' }) {
  if (!userId) return null
  try {
    const prop = property || (lease && lease.propertyId ? await Property.findById(lease.propertyId) : null)
    const row = await Notification.create({
      userId, role, kind, data, link,
      leaseId: lease ? lease._id : undefined,
      propertyId: prop ? prop._id : undefined,
      propertyName: prop ? prop.name : '',
    })
    if (EMAIL_KINDS.includes(kind)) await emailUser(userId, kind, data, prop ? prop.name : '', link)
    return row
  } catch (err) {
    console.error('Could not save a notification:', err.message)
    return null
  }
}

// Emails the same news. A failed email is only logged: it must not stop the notification or the action.
async function emailUser(userId, kind, data, propertyName, link) {
  try {
    const user = await User.findById(userId)
    if (!user || !user.email || user.reminders === false) return
    const mail = noticeEmail(kind, user, data, propertyName, link)
    if (mail) await send({ to: user.email, ...mail })
  } catch (err) {
    console.error('Could not email a notification:', err.message)
  }
}

// Where each side goes to see a lease
const leaseLink = (lease, role) => (role === 'landlord' ? `/landlord/properties/${lease.propertyId}/leases` : '/tenant/lease')

module.exports = { notify, leaseLink }