// Invite emails (FR-09). The link carries a one-time token; the lease stores only its hash.
const crypto = require('crypto')
const mailer = require('./mailer')
const oneTime = require('./oneTimeToken')

const appUrl = () => (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const fmt = (d) => new Date(d).toISOString().slice(0, 10)

const inviteLink = (token) => `${appUrl()}/tenant/invite?token=${token}`

async function sendInvite(lease, property, landlord) {
  const token = crypto.randomBytes(32).toString('hex')
  lease.inviteTokenHash = oneTime.hash(token)
  await lease.save()
  const link = inviteLink(token)
  await mailer.send({
    to: lease.tenantEmail,
    subject: `${landlord.name} invited you to a lease on Tenancy`,
    text: `${landlord.name} added you as the tenant of ${property.name}, ${property.address}.\n\n`
      + `Rent: BHD ${lease.rent} a month, due on day ${lease.dueDay}\nLease: ${fmt(lease.start)} to ${fmt(lease.end)}\n\n`
      + `Open this link to read and sign the contract:\n${link}\n\n`
      + `دعاك ${landlord.name} لعقد إيجار في Tenancy. افتح الرابط أعلاه لقراءة العقد وتوقيعه.`,
  })
  return token
}

module.exports = { sendInvite, inviteLink }
