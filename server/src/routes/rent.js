// /api/leases/:id/rent — rent months and payment proof (FR-12, FR-13)
const router = require('express').Router({ mergeParams: true })
const mongoose = require('mongoose')
const { z } = require('zod')
const RentMonth = require('../models/RentMonth')
const File = require('../models/File')
const User = require('../models/User')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../middleware/validate')
const upload = require('../middleware/upload')
const { requireLeaseParty } = require('../middleware/membership')
const { notify } = require('../lib/notify')
const { ApiError, notFound, badRequest } = require('../lib/errors')
const clock = require('../lib/clock')
const { issueReceipt } = require('../lib/receipts')
const { ensureMonths } = require('../lib/rent')

// Only the two people on the lease; anyone else gets 404
router.use(requireAuth, requireLeaseParty())

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date').transform((s) => new Date(`${s}T00:00:00.000Z`))

// The wrong side gets 404 too, so nobody learns what they cannot do
function only(req, role) {
  if (req.partyRole !== role) throw notFound('Rent month')
}

// The month must belong to this lease
async function findMonth(req) {
  const { monthId } = req.params
  const m = mongoose.isValidObjectId(monthId) ? await RentMonth.findOne({ _id: monthId, leaseId: req.lease._id }) : null
  if (!m) throw notFound('Rent month')
  return m
}

// GET /api/leases/:id/rent — every month, newest first, plus the next payment
router.get('/', async (req, res) => {
  await ensureMonths(req.lease)
  const now = clock.now()
  const months = (await RentMonth.find({ leaseId: req.lease._id }))
    .sort((a, b) => b.month.localeCompare(a.month))
    .map((m) => m.toPublic(now))
  // The oldest month that still needs paying
  const next = [...months].reverse().find((m) => ['due', 'late', 'rejected', 'upcoming'].includes(m.status))
  res.json({
    months,
    nextDue: next ? next.dueDate : null,
    nextAmount: next ? next.amount : null,
    toReview: months.filter((m) => m.status === 'proofUploaded').length,
  })
})

// POST /api/leases/:id/rent/:monthId/proof — the tenant uploads payment proof
const proofBody = z.object({
  paidOn: isoDate.refine((d) => d.getTime() <= clock.now(), 'The payment date cannot be in the future'),
  reference: z.string().trim().max(40, 'Use at most 40 characters').optional().default(''),
})

router.post('/:monthId/proof',
  upload.single('proof', [upload.PNG, upload.JPEG, upload.PDF]),
  validate({ body: proofBody }),
  async (req, res) => {
    only(req, 'tenant')
    const m = await findMonth(req)
    // 'due' also covers late and upcoming months; 'rejected' means try again
    if (!['due', 'rejected'].includes(m.status)) throw new ApiError(409, 'not_open', 'This month is not waiting for a payment')
    if (!req.file) throw badRequest('Attach the payment proof', { proof: 'Attach the payment proof' })

    const f = req.file
    const file = await File.create({ ownerId: req.userId, name: f.originalname.slice(0, 120), mime: f.mimetype, size: f.size, sha256: f.sha256, data: f.buffer })
    m.proof = { fileId: file._id, paidOn: req.body.paidOn, reference: req.body.reference, uploadedAt: new Date(clock.now()) }
    m.status = 'proofUploaded'
    m.rejectReason = ''
    await m.save()

    const me = await User.findById(req.userId)
    await notify({
      userId: req.lease.landlordId, role: 'landlord', kind: 'rent_proof_uploaded', lease: req.lease,
      data: { name: me.name, month: m.month, amount: m.amount },
      link: `/landlord/properties/${req.lease.propertyId}/rent`,
    })
    res.json({ month: m.toPublic() })
  })

// GET /api/leases/:id/rent/:monthId/proof — both sides can open the proof file
router.get('/:monthId/proof', async (req, res) => {
  const m = await findMonth(req)
  const f = m.proof && m.proof.fileId ? await File.findById(m.proof.fileId) : null
  if (!f) throw notFound('Payment proof')
  res.set({ 'Content-Type': f.mime, 'Content-Disposition': `inline; filename="${f.name.replace(/[^\w.\- ]/g, '_')}"`, 'Cache-Control': 'private, no-store' })
  res.send(Buffer.from(f.data))
})

// Only a month with proof waiting can be reviewed
function checkWaiting(m) {
  if (m.status !== 'proofUploaded') throw new ApiError(409, 'nothing_to_review', 'There is no payment proof to review')
}

// POST /api/leases/:id/rent/:monthId/confirm — the landlord confirms; a receipt is issued
router.post('/:monthId/confirm', async (req, res) => {
  only(req, 'landlord')
  const m = await findMonth(req)
  checkWaiting(m)
  m.status = 'paid'
  m.reviewedAt = new Date(clock.now())
  m.paidLate = new Date(m.proof.paidOn) > new Date(m.dueDate)
  const receipt = await issueReceipt(m, req.lease)
  m.receiptId = receipt._id
  await m.save()

  await notify({
    userId: req.lease.tenantId, role: 'tenant', kind: 'rent_confirmed', lease: req.lease,
    data: { month: m.month, amount: m.amount, receiptNo: receipt.toPublic().no },
    link: '/tenant/lease/receipts',
  })
  res.json({ month: m.toPublic(), receipt: receipt.toPublic() })
})

// POST /api/leases/:id/rent/:monthId/reject — the landlord rejects with a reason; the tenant can upload again
const rejectBody = z.object({
  reason: z.string({ message: 'Give a reason' }).trim().min(1, 'Give a reason').max(300, 'Use at most 300 characters'),
})

router.post('/:monthId/reject', validate({ body: rejectBody }), async (req, res) => {
  only(req, 'landlord')
  const m = await findMonth(req)
  checkWaiting(m)
  m.status = 'rejected'
  m.reviewedAt = new Date(clock.now())
  m.rejectReason = req.body.reason
  await m.save()

  await notify({
    userId: req.lease.tenantId, role: 'tenant', kind: 'rent_rejected', lease: req.lease,
    data: { month: m.month, amount: m.amount, reason: m.rejectReason },
    link: '/tenant/lease/pay',
  })
  res.json({ month: m.toPublic() })
})

module.exports = router