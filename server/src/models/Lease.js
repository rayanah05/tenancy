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
    tenantPhone: { type: String, default: '' }, // for the WhatsApp buttons
    status: { type: String, enum: ['pending', 'active', 'declined', 'withdrawn', 'ended'], default: 'pending', index: true },
    // The contract both sides sign (see lib/contract.js)
    contract: {
      snapshot: { type: mongoose.Schema.Types.Mixed },
      hash: String,
      fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File' },
      landlordSignedName: String,
      landlordSignedAt: Date,
      tenantSignedName: String,
      tenantSignedAt: Date,
      landlordSignMethod: { type: String, enum: ['draw', 'type'] },
      landlordSignImage: String,
      tenantSignMethod: { type: String, enum: ['draw', 'type'] },
      tenantSignImage: String,
    },
    inviteTokenHash: String,
    originalEnd: Date, // set when the lease is ended early
    // Ending the lease early (see routes/ending.js). One open request at a time; every step is kept in history.
    ending: {
      status: { type: String, enum: ['requested', 'agreed', 'declined', 'withdrawn', 'notice'] },
      awaiting: { type: String, enum: ['landlord', 'tenant'] }, // who must answer now
      requestedBy: { type: String, enum: ['landlord', 'tenant'] },
      reason: String,
      date: Date, // the date on the table (or the agreed / notice date)
      openedAt: Date,
      history: [{ _id: false, by: String, name: String, action: String, date: Date, note: String, at: Date }],
    },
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
    originalEnd: this.originalEnd || null,
    ending: this.ending && this.ending.status ? {
      status: this.ending.status, awaiting: this.ending.awaiting || null, requestedBy: this.ending.requestedBy,
      reason: this.ending.reason, date: this.ending.date, openedAt: this.ending.openedAt,
      history: (this.ending.history || []).map((h) => ({ by: h.by, name: h.name, action: h.action, date: h.date, note: h.note, at: h.at })),
    } : null,
    contract: this.contract && this.contract.hash ? {
      kind: this.contract.snapshot.kind,
      hash: this.contract.hash,
      landlordSignedName: this.contract.landlordSignedName, landlordSignedAt: this.contract.landlordSignedAt,
      tenantSignedName: this.contract.tenantSignedName || null, tenantSignedAt: this.contract.tenantSignedAt || null,
      landlordSignMethod: this.contract.landlordSignMethod || 'type', tenantSignMethod: this.contract.tenantSignMethod || (this.contract.tenantSignedAt ? 'type' : null),
    } : null,
  }
}

module.exports = mongoose.models.Lease || mongoose.model('Lease', leaseSchema)
