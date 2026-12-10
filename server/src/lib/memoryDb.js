// Swaps every Mongoose model for an in-memory one. Must run before the routes are loaded.
const path = require('path')
const memoryModel = require('./memoryModel')

const MODELS = {
  User: [{ phone: '', emailVerified: false, language: 'en', reminders: true, tokenVersion: 0 }, ['email']],
  Property: [{ type: 'flat', bedrooms: 1, photoUrl: '' }, []],
  Lease: [{ status: 'pending', tenantPhone: '' }, []],
  File: [{}, []],
  Notification: [{ readAt: null, data: {}, link: '', propertyName: '' }, []],
  RentMonth: [{ status: 'due', rejectReason: '', paidLate: false, proof: null }, []],
  Receipt: [{ propertyName: '', propertyAddress: '', landlordName: '', tenantName: '' }, []],
  Counter: [{ seq: 0 }, ['_id']],
  Request: [{ description: '', status: 'new', history: [] }, []],
}

function useMemoryModels() {
  const out = {}
  for (const [name, [defaults, unique]] of Object.entries(MODELS)) {
    const file = require.resolve(path.join(__dirname, '../models', name))
    const real = require(file)
    const Fake = memoryModel(real.schema.methods, defaults, { unique })
    require.cache[file].exports = Fake
    out[name] = Fake
  }
  return out
}

module.exports = { useMemoryModels, MODELS }
