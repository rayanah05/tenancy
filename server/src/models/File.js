// files collection: uploaded contract PDFs (and later rent proofs).
// Small files (≤ 5 MB) are stored in MongoDB itself, so they are private and backed up with the data.
const mongoose = require('mongoose')

const fileSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    sha256: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
)

module.exports = mongoose.models.File || mongoose.model('File', fileSchema)
