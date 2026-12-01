// An in-memory stand-in for a Mongoose model. Used by the tests when no MongoDB is available,
// and by `npm run demo`, which runs the whole API without a database (data is lost on restart).
// It supports only what the routes use.
const crypto = require('crypto')

function matches(doc, query) {
  return Object.entries(query).every(([k, v]) => {
    const val = doc[k]
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('$gt' in v) return val != null && val > v.$gt
      if ('$in' in v) return v.$in.map(String).includes(String(val))
      if ('$ne' in v) return String(val) !== String(v.$ne)
    }
    return String(val) === String(v)
  })
}

module.exports = function memoryModel(methods = {}, defaults = {}, { unique = [] } = {}) {
  const rows = []
  let tick = 0
  class Doc {
    constructor(data) {
      Object.assign(this, structuredClone(defaults), data)
      if (!this._id) this._id = crypto.randomBytes(12).toString('hex')
    }
    async save() {
      const now = new Date(Date.now() + (tick += 1))
      this.createdAt ??= now
      this.updatedAt = now
      if (!rows.includes(this)) {
        for (const field of unique) {
          if (rows.some((r) => r[field] === this[field])) { const e = new Error('duplicate'); e.code = 11000; throw e }
        }
        rows.push(this)
      }
      return this
    }
    async deleteOne() { const i = rows.indexOf(this); if (i >= 0) rows.splice(i, 1) }
    static async create(data) { return new Doc(data).save() }
    static async exists(q) { return rows.some((r) => matches(r, q)) ? { _id: 1 } : null }
    static async find(q = {}) {
      if (q.$or) return rows.filter((r) => q.$or.some((sub) => matches(r, sub)))
      return rows.filter((r) => matches(r, q))
    }
    static async findOne(q) { return rows.find((r) => matches(r, q)) || null }
    static async findById(id) { return rows.find((r) => String(r._id) === String(id)) || null }
    static async countDocuments(q = {}) { return (await Doc.find(q)).length }
    static async updateOne(q, update) {
      const r = rows.find((x) => matches(x, q))
      if (!r) return { matchedCount: 0 }
      for (const [k, n] of Object.entries(update.$inc || {})) r[k] = (r[k] || 0) + n
      Object.assign(r, update.$set || {})
      return { matchedCount: 1 }
    }
    static _reset() { rows.length = 0 }
  }
  Object.assign(Doc.prototype, methods)
  return Doc
}
