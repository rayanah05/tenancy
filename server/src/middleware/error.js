// Turns every error into { error: { code, message, details } } and hides internals in production.
const { ApiError } = require('../lib/errors')
const { env } = require('../config')

// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } })
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'bad_json', message: 'The request body is not valid JSON' } })
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ error: { code: 'duplicate', message: 'This already exists' } })
  }
  if (env !== 'test') console.error(err)
  res.status(500).json({ error: { code: 'server_error', message: 'Something went wrong. Please try again.' } })
}
