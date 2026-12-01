// users collection (FR-01 to FR-06)
const mongoose = require('mongoose')

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true },
    emailVerified: { type: Boolean, default: false },
    language: { type: String, enum: ['en', 'ar'], default: 'en' },
    reminders: { type: Boolean, default: true },
    // Bumped on logout and password change: every older refresh token stops working
    tokenVersion: { type: Number, default: 0 },
    // Only SHA-256 hashes of one-time tokens are stored, never the tokens themselves
    verifyTokenHash: String,
    verifyTokenExpires: Date,
    resetTokenHash: String,
    resetTokenExpires: Date,
    passwordChangedAt: Date,
  },
  { timestamps: true },
)

// What the API sends to the browser: never hashes or tokens
userSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    phone: this.phone,
    emailVerified: this.emailVerified,
    language: this.language,
    reminders: this.reminders,
    passwordChangedAt: this.passwordChangedAt || null,
  }
}

module.exports = mongoose.models.User || mongoose.model('User', userSchema)
