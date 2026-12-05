// Signing a contract: either a drawn signature (a small PNG from the signature pad)
// or the person's full name typed in. Both are tied to the logged-in account.
const { z } = require('zod')
const { badRequest } = require('./errors')
const { nameMatches } = require('./contract')

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const MAX_IMAGE_CHARS = 200000 // about 150 KB of PNG; a pad drawing is usually 5–30 KB
const DATA_URL = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/

const fields = {
  signMethod: z.enum(['draw', 'type']).default('type'),
  signature: z.string().trim().min(1, 'Sign the contract first').max(MAX_IMAGE_CHARS, 'The signature image is too large'),
}

function read(body, accountName) {
  if (body.signMethod === 'draw') {
    const m = DATA_URL.exec(body.signature)
    const png = m ? Buffer.from(m[1], 'base64') : null
    if (!png || png.length < 100 || !png.subarray(0, 8).equals(PNG_MAGIC)) {
      throw badRequest('Draw your signature in the box', { signature: 'Draw your signature in the box' })
    }
    return { method: 'draw', image: body.signature }
  }
  if (body.signature.length > 80 || !nameMatches(body.signature, accountName)) {
    throw badRequest('Sign with your full name as it appears on your account', { signature: `Type your name exactly: ${accountName}` })
  }
  return { method: 'type', text: accountName }
}

module.exports = { fields, read }
