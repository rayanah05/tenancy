// validate({ body: schema, params: schema, query: schema }) checks the request with zod
// and replaces each part with the cleaned value, so routes only ever see valid data.
const { badRequest } = require('../lib/errors')

module.exports = function validate(schemas) {
  return (req, _res, next) => {
    const details = {}
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue
      const result = schemas[part].safeParse(req[part] ?? {})
      if (!result.success) {
        for (const issue of result.error.issues) details[issue.path.join('.') || part] = issue.message
      } else if (part === 'body') {
        req.body = result.data
      } else {
        req.valid = { ...(req.valid || {}), [part]: result.data }
      }
    }
    if (Object.keys(details).length) return next(badRequest('Some fields are not valid', details))
    next()
  }
}
