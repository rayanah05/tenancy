// Checks the access token and puts the user id on req.userId. Used on every private route.
const { verifyAccess } = require('../lib/tokens')
const { unauthorized } = require('../lib/errors')

module.exports = function requireAuth(req, _res, next) {
  const header = req.get('authorization') || ''
  const [scheme, token] = header.split(' ')
  if (scheme !== 'Bearer' || !token) return next(unauthorized())
  try {
    req.userId = verifyAccess(token).sub
    next()
  } catch {
    next(unauthorized('Your session has expired. Please log in again.'))
  }
}
