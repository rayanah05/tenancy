// Random tokens for email links. The link carries the token; the database keeps only its hash.
const crypto = require('crypto')

const hash = (token) => crypto.createHash('sha256').update(String(token)).digest('hex')

function create(minutes) {
  const token = crypto.randomBytes(32).toString('hex')
  return { token, hash: hash(token), expires: new Date(Date.now() + minutes * 60 * 1000) }
}

module.exports = { create, hash }
