// A repair request from the tenant (FR-16 to FR-18). Every change is kept in history.
const mongoose = require('mongoose')

const { ObjectId } = mongoose.Schema.Types

const CATEGORIES = ['plumbing', 'electrical', 'ac', 'appliance', 'other']
const STATUSES = ['new', 'accepted', 'inProgress', 'fixed']

const schema = new mongoose.Schema({
  leaseId: { type: ObjectId, ref: 'Lease', required: true },
  propertyId: { type: ObjectId, ref: 'Property', required: true },
  landlordId: { type: ObjectId, ref: 'User', required: true },
  tenantId: { type: ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 80 },
  category: { type: String, enum: CATEGORIES, required: true },
  description: { type: String, default: '', maxlength: 1000 },
  photoFileId: { type: ObjectId, ref: 'File', required: true },
  status: { type: String, enum: STATUSES, default: 'new' },
  // Each step: who did it, their name, the status after it, and any reply text
  history: [{ _id: false, by: String, name: String, status: String, text: String, at: Date }],
}, { timestamps: true })

schema.index({ leaseId: 1, createdAt: -1 })

// full = true adds the history (for the details page)
schema.methods.toPublic = function toPublic(full = false) {
  const history = (this.history || []).map((h) => ({ by: h.by, name: h.name, status: h.status, text: h.text || '', at: h.at }))
  const replies = history.filter((h) => h.by === 'landlord' && h.text)
  const out = {
    id: String(this._id),
    leaseId: String(this.leaseId),
    title: this.title,
    category: this.category,
    description: this.description || '',
    status: this.status,
    reply: replies.length ? replies[replies.length - 1].text : null, // the landlord's newest reply
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  }
  if (full) out.history = history
  return out
}

module.exports = mongoose.models.Request || mongoose.model('Request', schema)
module.exports.CATEGORIES = CATEGORIES
module.exports.STATUSES = STATUSES