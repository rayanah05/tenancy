// leases collection (FR-08 to FR-10)
const mongoose = require('mongoose')

const leaseSchema = new mongoose.Schema(
  {
    propertyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    landlordId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    tenantEmail: { type: String, required: true, lowercase: true, trim: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    rent: { type: Number, required: true, min: 0.001 }, // BHD, up to 3 decimals (fils)
    dueDay: { type: Number, required: true, min: 1, max: 28 },
    status: { type: String, enum: ['pending', 'active', 'declined', 'ended'], default: 'pending', index: true },
    inviteTokenHash: String,
    respondedAt: Date,
  },
  { timestamps: true },
)

// A lease counts as ended once its end date has passed
leaseSchema.methods.currentStatus = function currentStatus(now = new Date()) {
  if (this.status === 'active' && this.end < now) return 'ended'
  return this.status
}

leaseSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    propertyId: String(this.propertyId),
    tenantEmail: this.tenantEmail,
    tenantId: this.tenantId ? String(this.tenantId) : null,
    start: this.start, end: this.end, rent: this.rent, dueDay: this.dueDay,
    status: this.currentStatus(),
  }
}

module.exports = mongoose.models.Lease || mongoose.model('Lease', leaseSchema)
