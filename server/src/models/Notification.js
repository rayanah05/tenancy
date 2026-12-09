// An in-app notification for one person (FR-20). Created by lib/notify.js when something happens on a lease.
const mongoose = require('mongoose')

const KINDS = [
  'invite_received', 'invite_accepted', 'invite_declined',
  'ending_requested', 'ending_answered', 'ending_withdrawn', 'ending_notice',
  // used by the rent and repairs modules
  'rent_due', 'rent_proof_uploaded', 'rent_confirmed', 'rent_rejected', 'request_new', 'request_updated',
]

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, enum: ['landlord', 'tenant'], required: true },
  kind: { type: String, enum: KINDS, required: true },
  leaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lease' },
  propertyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Property' },
  propertyName: { type: String, default: '' },
  data: { type: mongoose.Schema.Types.Mixed, default: {} }, // small values for the text, like a name or a date
  link: { type: String, default: '' }, // the page the quick button opens
  readAt: { type: Date, default: null },
}, { timestamps: true })

schema.index({ userId: 1, createdAt: -1 })

schema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id), role: this.role, kind: this.kind,
    leaseId: this.leaseId ? String(this.leaseId) : null,
    propertyName: this.propertyName, data: this.data || {}, link: this.link,
    read: Boolean(this.readAt), createdAt: this.createdAt,
  }
}

module.exports = mongoose.models.Notification || mongoose.model('Notification', schema)
module.exports.KINDS = KINDS
