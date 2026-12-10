// One month of rent on a lease (FR-12). Created when the tenant signs (see lib/rent.js).
const mongoose = require('mongoose')

const { ObjectId } = mongoose.Schema.Types

const schema = new mongoose.Schema({
  leaseId: { type: ObjectId, ref: 'Lease', required: true },
  propertyId: { type: ObjectId, ref: 'Property', required: true },
  landlordId: { type: ObjectId, ref: 'User', required: true },
  tenantId: { type: ObjectId, ref: 'User', required: true },
  month: { type: String, required: true }, // like '2027-01'
  dueDate: { type: Date, required: true }, // UTC, on the lease's dueDay
  amount: { type: Number, required: true, min: 0.001 }, // BHD, up to 3 decimals (fils)
  // What people did. 'late' is not stored: it is worked out when the month is read.
  status: { type: String, enum: ['due', 'proofUploaded', 'paid', 'rejected'], default: 'due' },
  // The tenant's newest payment proof
  proof: {
    fileId: { type: ObjectId, ref: 'File' },
    paidOn: Date,
    reference: String,
    uploadedAt: Date,
  },
  reviewedAt: Date,
  rejectReason: { type: String, default: '' },
  paidLate: { type: Boolean, default: false },
  receiptId: { type: ObjectId, ref: 'Receipt' },
}, { timestamps: true })

// One row per month on each lease
schema.index({ leaseId: 1, month: 1 }, { unique: true })

const clock = require('../lib/clock')
const DAY = 24 * 60 * 60 * 1000

// What the month shows now, like Lease.currentStatus().
// 'late' and 'upcoming' come from the date; the other states are what someone did.
schema.methods.currentStatus = function currentStatus(now = clock.now()) {
  if (this.status !== 'due') return this.status // proofUploaded, paid or rejected
  const due = new Date(this.dueDate).getTime()
  if (now >= due + DAY) return 'late' // late from the day after the due date
  if (due - now > 31 * DAY) return 'upcoming' // more than a month away
  return 'due'
}

schema.methods.toPublic = function toPublic(now = clock.now()) {
  const status = this.currentStatus(now)
  // A proof counts once there is a file or a payment date (the demo's paid months have a date but no file)
  const hasProof = Boolean(this.proof && (this.proof.fileId || this.proof.paidOn))
  return {
    id: String(this._id),
    month: this.month,
    amount: this.amount,
    dueDate: this.dueDate,
    status,
    daysLate: status === 'late' ? Math.floor((now - new Date(this.dueDate).getTime()) / DAY) : 0,
    proof: hasProof ? { paidOn: this.proof.paidOn, reference: this.proof.reference || '', uploadedAt: this.proof.uploadedAt } : null,
    paidLate: Boolean(this.paidLate),
    rejectReason: this.rejectReason || null,
    receiptId: this.receiptId ? String(this.receiptId) : null,
  }
}

module.exports = mongoose.models.RentMonth || mongoose.model('RentMonth', schema)