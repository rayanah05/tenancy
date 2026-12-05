// File uploads: kept in memory, then saved to MongoDB. PDF only for contracts, 5 MB at most (NFR-04).
const multer = require('multer')
const crypto = require('crypto')
const { badRequest } = require('../lib/errors')

const MAX = 5 * 1024 * 1024

function single(field, types) {
  const m = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX, files: 1 } }).single(field)
  return (req, res, next) => m(req, res, (err) => {
    if (err && err.code === 'LIMIT_FILE_SIZE') return next(badRequest('The file is larger than 5 MB', { [field]: 'The file is larger than 5 MB' }))
    if (err) return next(badRequest('The file could not be uploaded', { [field]: err.message }))
    const f = req.file
    if (f) {
      // Check the real file type from its first bytes, not only the name the browser sent
      const isPdf = f.buffer.subarray(0, 5).toString('latin1') === '%PDF-'
      if (!types.includes(f.mimetype) || (types.includes('application/pdf') && !isPdf)) {
        return next(badRequest('Upload a PDF file', { [field]: 'Upload a PDF file' }))
      }
      f.sha256 = crypto.createHash('sha256').update(f.buffer).digest('hex')
    }
    next()
  })
}

module.exports = { single, MAX }
