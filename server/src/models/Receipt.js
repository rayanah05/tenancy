// A rent receipt (FR-14). Created only when the landlord confirms a payment.
// Names and the address are copied in, so later changes do not alter old receipts.
const mongoose = require('mongoose')

const { ObjectId } = mongoose.Schema.Types

const schema = new mongoose.Schema({
  receiptNo: { type: Number, required: true }, // 1, 2, 3… per landlord, shown as 0001
  leaseId: { type: ObjectId, ref: 'Lease', required: true },
  rentMonthId: { type: ObjectId, ref: 'RentMonth', required: true },
  landlordId: { type: ObjectId, ref: 'User', required: true },
  tenantId: { type: ObjectId, ref: 'User', required: true },
  propertyName: { type: String, default: '' },
  propertyAddress: { type: String, default: '' },
  landlordName: { type: String, default: '' },
  tenantName: { type: String, default: '' },
  month: { type: String, required: true }, // like '2027-01'
  amount: { type: Number, required: true }, // BHD
  paidOn: Date,
  issuedAt: { type: Date, required: true },
}, { timestamps: true })

schema.index({ landlordId: 1, receiptNo: 1 }, { unique: true })

schema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    no: String(this.receiptNo).padStart(4, '0'),
    leaseId: String(this.leaseId),
    month: this.month,
    amount: this.amount,
    paidOn: this.paidOn,
    issuedAt: this.issuedAt,
    propertyName: this.propertyName,
    propertyAddress: this.propertyAddress,
    landlordName: this.landlordName,
    tenantName: this.tenantName,
  }
}

module.exports = mongoose.models.Receipt || mongoose.model('Receipt', schema)