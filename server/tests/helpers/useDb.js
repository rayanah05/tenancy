// Tests run against a real MongoDB when MONGODB_URI_TEST is set (GitHub Actions does this),
// and against in-memory fakes otherwise. Call useDb() at the top of a test file, before requiring the app.
const mongoose = require('mongoose')

const realDb = Boolean(process.env.MONGODB_URI_TEST)

function useDb({ fakes = {} } = {}) {
  if (!realDb) {
    for (const [path, factory] of Object.entries(fakes)) jest.doMock(path, factory)
    return { realDb, reset: () => Object.keys(fakes).forEach((p) => require(p)._reset()) }
  }
  beforeAll(async () => { await mongoose.connect(process.env.MONGODB_URI_TEST) })
  afterAll(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect() })
  return { realDb, reset: () => Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({}))) }
}

module.exports = { useDb, realDb }
