// File uploads: kept in memory, then saved to MongoDB. 5 MB at most (NFR-04).
// Contracts accept PDF only; rent proof accepts PNG, JPEG or PDF; repair photos accept PNG or JPEG.
const multer = require('multer')
const crypto = require('crypto')
const { badRequest } = require('../lib/errors')

const MAX = 5 * 1024 * 1024
const PDF = 'application/pdf'
const PNG = 'image/png'
const JPEG = 'image/jpeg'

// The real type of a file, read from its first bytes (not the name the browser sent)
function realType(buf) {
  if (buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return PNG
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return JPEG
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return PDF
  return null
}

// 'Upload a PDF file', 'Upload a PNG or JPEG file', 'Upload a PNG, JPEG or PDF file'
const NAMES = { [PDF]: 'PDF', [PNG]: 'PNG', [JPEG]: 'JPEG' }
function wrongTypeMessage(types) {
  const names = types.map((t) => NAMES[t])
  if (names.length === 1) return `Upload a ${names[0]} file`
  return `Upload a ${names.slice(0, -1).join(', ')} or ${names[names.length - 1]} file`
}

function single(field, types) {
  const m = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX, files: 1 } }).single(field)
  return (req, res, next) => m(req, res, (err) => {
    if (err && err.code === 'LIMIT_FILE_SIZE') return next(badRequest('The file is larger than 5 MB', { [field]: 'The file is larger than 5 MB' }))
    if (err) return next(badRequest('The file could not be uploaded', { [field]: err.message }))
    const f = req.file
    if (f) {
      // Both the type the browser sent and the real type must be allowed
      const type = realType(f.buffer)
      if (!types.includes(f.mimetype) || !types.includes(type)) {
        const msg = wrongTypeMessage(types)
        return next(badRequest(msg, { [field]: msg }))
      }
      f.mimetype = type // keep the real type
      f.sha256 = crypto.createHash('sha256').update(f.buffer).digest('hex')
    }
    next()
  })
}

module.exports = { single, MAX, PDF, PNG, JPEG }