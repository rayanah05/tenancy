// /api/leases/:id/ending — ending a lease early (FR-22).
// 1. One side asks, with a reason and a proposed date, and signs the request.
// 2. The other side talks to them (WhatsApp buttons in the app), then agrees, suggests another date or declines.
// 3. When both agree, the lease ends on the agreed date.
// 4. If the other side declines, or does not answer within 7 days, either side may end it with at least 30 days' notice.
const router = require('express').Router({ mergeParams: true })
const { z } = require('zod')
const User = require('../models/User')
const Property = require('../models/Property')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../middleware/validate')
const { requireLeaseParty } = require('../middleware/membership')
const contract = require('../lib/contract')
const mailer = require('../lib/mailer')
const { notify, leaseLink } = require('../lib/notify')
const { ApiError, badRequest } = require('../lib/errors')
const clock = require('../lib/clock')
const { emitAsync } = require('../lib/events')

router.use(requireAuth, requireLeaseParty())

const DAY = 24 * 60 * 60 * 1000
const today = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())) }
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date').transform((s) => new Date(`${s}T00:00:00.000Z`))
const signature = z.string().trim().min(1, 'Type your full name to sign').max(80)
const other = (role) => (role === 'landlord' ? 'tenant' : 'landlord')
const fmt = (d) => new Date(d).toISOString().slice(0, 10)

async function load(req) {
  const me = await User.findById(req.userId)
  const lease = req.lease
  if (lease.currentStatus() !== 'active') throw new ApiError(409, 'not_active', 'Only an active lease can be ended early')
  return { me, lease, role: req.partyRole }
}

function checkSignature(typed, me) {
  if (!contract.nameMatches(typed, me.name)) {
    throw badRequest('Sign with your full name as it appears on your account', { signature: `Type your name exactly: ${me.name}` })
  }
}

function checkDate(date, lease, field = 'date') {
  if (date < today()) throw badRequest('Pick a date from today onwards', { [field]: 'Pick a date from today onwards' })
  if (date >= lease.end) throw badRequest('Pick a date before the lease ends', { [field]: `The lease already ends on ${fmt(lease.end)}` })
}

// Tell the other person in the app and by email
async function tellOther(lease, role, subject, text, note) {
  const otherId = role === 'landlord' ? lease.tenantId : lease.landlordId
  const [person, property] = await Promise.all([User.findById(otherId), Property.findById(lease.propertyId)])
  if (!person) return
  if (note) await notify({ userId: otherId, role: other(role), kind: note.kind, lease, property, data: note.data, link: leaseLink(lease, other(role)) })
  const link = `${(process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')}/contract/${lease._id}`
  await mailer.send({ to: person.email, subject: `${subject} (${property ? property.name : 'your lease'})`, text: `${text}\n\nOpen the lease to reply:\n${link}` })
}

function log(lease, entry) {
  lease.ending.history = [...(lease.ending.history || []), { ...entry, at: new Date() }]
}

async function finish(lease, date) {
  lease.originalEnd = lease.originalEnd || lease.end
  lease.end = date
  await lease.save()
  await emitAsync('lease:ended', { lease, end: date }) // the rent module removes months after the new end
}

const reply = async (req, res, lease) => {
  await lease.save()
  res.json({ lease: lease.toPublic() })
}

// POST /api/leases/:id/ending — ask to end the lease early
router.post('/', validate({ body: z.object({
  reason: z.string().trim().min(5, 'Explain the reason in a few words').max(500),
  date: isoDate,
  signature,
}) }), async (req, res) => {
  const { me, lease, role } = await load(req)
  if (lease.ending && lease.ending.status === 'requested') throw new ApiError(409, 'request_open', 'There is already a request to end this lease. Answer or withdraw it first.')
  if (lease.ending && lease.ending.status === 'notice') throw new ApiError(409, 'notice_given', 'Notice has already been given on this lease')
  checkSignature(req.body.signature, me)
  checkDate(req.body.date, lease)
  lease.ending = { status: 'requested', awaiting: other(role), requestedBy: role, reason: req.body.reason, date: req.body.date, openedAt: new Date(), history: [] }
  log(lease, { by: role, name: me.name, action: 'requested', date: req.body.date, note: req.body.reason })
  await tellOther(lease, role, `${me.name} asked to end the lease early`, `${me.name} would like to end the lease on ${fmt(req.body.date)}.\nReason: ${req.body.reason}\n\nPlease talk to them, then agree, suggest another date or decline in Tenancy.`, { kind: 'ending_requested', data: { name: me.name, date: fmt(req.body.date) } })
  await reply(req, res, lease)
})

// POST /api/leases/:id/ending/respond — the side being asked agrees, suggests another date, or declines
router.post('/respond', validate({ body: z.discriminatedUnion('action', [
  z.object({ action: z.literal('agree'), signature }),
  z.object({ action: z.literal('counter'), date: isoDate, note: z.string().trim().max(500).optional().default(''), signature }),
  z.object({ action: z.literal('decline'), note: z.string().trim().max(500).optional().default('') }),
], { message: 'Choose agree, another date or decline' }) }), async (req, res) => {
  const { me, lease, role } = await load(req)
  const e = lease.ending
  if (!e || e.status !== 'requested') throw new ApiError(409, 'no_request', 'There is no open request to answer')
  if (e.awaiting !== role) throw new ApiError(409, 'not_your_turn', 'You are waiting for the other side to answer')
  const b = req.body
  if (b.action === 'agree') {
    checkSignature(b.signature, me)
    checkDate(e.date, lease)
    e.status = 'agreed'
    e.awaiting = undefined
    log(lease, { by: role, name: me.name, action: 'agreed', date: e.date })
    await finish(lease, e.date)
    await tellOther(lease, role, `${me.name} agreed to end the lease early`, `You both agreed: the lease ends on ${fmt(e.date)}.`, { kind: 'ending_answered', data: { name: me.name, action: 'agreed', date: fmt(e.date) } })
  } else if (b.action === 'counter') {
    checkSignature(b.signature, me)
    checkDate(b.date, lease)
    e.date = b.date
    e.awaiting = other(role)
    log(lease, { by: role, name: me.name, action: 'countered', date: b.date, note: b.note })
    await tellOther(lease, role, `${me.name} suggested another end date`, `${me.name} suggested ending the lease on ${fmt(b.date)}.${b.note ? `\nNote: ${b.note}` : ''}`, { kind: 'ending_answered', data: { name: me.name, action: 'countered', date: fmt(b.date) } })
  } else {
    e.status = 'declined'
    e.awaiting = undefined
    log(lease, { by: role, name: me.name, action: 'declined', note: b.note })
    await tellOther(lease, role, `${me.name} declined to end the lease early`, `${me.name} declined.${b.note ? `\nNote: ${b.note}` : ''}\nThe lease continues. If you still need to leave, you can give at least 30 days' notice in Tenancy.`, { kind: 'ending_answered', data: { name: me.name, action: 'declined' } })
  }
  lease.markModified?.('ending')
  await reply(req, res, lease)
})

// POST /api/leases/:id/ending/withdraw — the person waiting for an answer takes their request back
router.post('/withdraw', async (req, res) => {
  const { me, lease, role } = await load(req)
  const e = lease.ending
  if (!e || e.status !== 'requested' || e.awaiting === role) throw new ApiError(409, 'no_request', 'You have no open request to withdraw')
  e.status = 'withdrawn'
  e.awaiting = undefined
  log(lease, { by: role, name: me.name, action: 'withdrawn' })
  lease.markModified?.('ending')
  await notify({ userId: role === 'landlord' ? lease.tenantId : lease.landlordId, role: other(role), kind: 'ending_withdrawn', lease, data: { name: me.name }, link: leaseLink(lease, other(role)) })
  await reply(req, res, lease)
})

// POST /api/leases/:id/ending/notice — end with at least 30 days' notice, only after trying to agree:
// the other side declined, or did not answer for 7 days
router.post('/notice', validate({ body: z.object({
  reason: z.string().trim().min(5, 'Explain the reason in a few words').max(500),
  date: isoDate,
  signature,
}) }), async (req, res) => {
  const { me, lease, role } = await load(req)
  const e = lease.ending
  const { noticeDays, answerDays } = contract.CANCELLATION_RULE
  const declined = e && e.status === 'declined'
  const unanswered = e && e.status === 'requested' && e.awaiting === other(role) && clock.now() - new Date(e.openedAt).getTime() >= answerDays * DAY
  if (!declined && !unanswered) {
    throw new ApiError(409, 'talk_first', `Ask the other side first. Notice is possible after they decline, or if they do not answer within ${answerDays} days.`)
  }
  checkSignature(req.body.signature, me)
  const earliest = new Date(today().getTime() + noticeDays * DAY)
  if (req.body.date < earliest) throw badRequest(`Give at least ${noticeDays} days' notice`, { date: `Pick ${fmt(earliest)} or later` })
  if (req.body.date >= lease.end) throw badRequest('Pick a date before the lease ends', { date: `The lease already ends on ${fmt(lease.end)}` })
  // set field by field: safe for both a real Mongoose document and the in-memory demo model
  Object.assign(e, { status: 'notice', awaiting: undefined, requestedBy: role, reason: req.body.reason, date: req.body.date })
  lease.markModified?.('ending')
  log(lease, { by: role, name: me.name, action: 'notice', date: req.body.date, note: req.body.reason })
  await finish(lease, req.body.date)
  await tellOther(lease, role, `${me.name} gave notice to end the lease`, `${me.name} gave notice. The lease ends on ${fmt(req.body.date)}.\nReason: ${req.body.reason}`, { kind: 'ending_notice', data: { name: me.name, date: fmt(req.body.date) } })
  await reply(req, res, lease)
})

module.exports = router
