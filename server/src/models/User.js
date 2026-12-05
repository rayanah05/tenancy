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
    // Profile photo: a small square image (data URL), resized in the browser before upload
    avatar: { type: String, default: '' },
    // Settings
    whatsappReminders: { type: Boolean, default: false },
    remindDays: { type: Number, enum: [1, 3, 7], default: 3 },
    startMode: { type: String, enum: ['landlord', 'tenant'], default: 'landlord' },
    // Where tenants should send rent (shown only to this landlord's tenants)
    bankIban: { type: String, default: '' },
    bankName: { type: String, default: '' },
    lastLoginAt: Date,
    lastLoginAgent: { type: String, default: '' },
    deletedAt: Date,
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
    avatar: this.avatar || '',
    whatsappReminders: this.whatsappReminders,
    remindDays: this.remindDays,
    startMode: this.startMode,
    bankIban: this.bankIban || '',
    bankName: this.bankName || '',
    lastLoginAt: this.lastLoginAt || null,
    lastLoginAgent: this.lastLoginAgent || '',
  }
}

module.exports = mongoose.models.User || mongoose.model('User', userSchema)
