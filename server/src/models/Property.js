// properties collection (FR-07)
const mongoose = require('mongoose')

const propertySchema = new mongoose.Schema(
  {
    landlordId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    address: { type: String, required: true, trim: true, maxlength: 160 },
    type: { type: String, enum: ['flat', 'villa', 'studio'], default: 'flat' },
    bedrooms: { type: Number, min: 0, max: 10, default: 1 },
    photoUrl: { type: String, default: '' },
  },
  { timestamps: true },
)

propertySchema.methods.toPublic = function toPublic() {
  return { id: String(this._id), name: this.name, address: this.address, type: this.type, bedrooms: this.bedrooms, photoUrl: this.photoUrl }
}

module.exports = mongoose.models.Property || mongoose.model('Property', propertySchema)
