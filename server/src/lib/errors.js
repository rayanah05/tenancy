// One error type for the whole API, so every failure reaches the client in the same shape.
class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

const notFound = (what = 'Resource') => new ApiError(404, 'not_found', `${what} not found`)
const unauthorized = (message = 'Please log in') => new ApiError(401, 'unauthorized', message)
const forbidden = (message = 'Not allowed') => new ApiError(403, 'forbidden', message)
const badRequest = (message, details) => new ApiError(400, 'bad_request', message, details)

module.exports = { ApiError, notFound, unauthorized, forbidden, badRequest }
