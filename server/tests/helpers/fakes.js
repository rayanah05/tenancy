// In-memory versions of every model (the same ones `npm run demo` uses)
const path = require('path')
const memoryModel = require('../../src/lib/memoryModel')
const { MODELS } = require('../../src/lib/memoryDb')

function fakes() {
  const out = {}
  for (const [name, [defaults, unique]] of Object.entries(MODELS)) {
    const file = path.join(__dirname, '../../src/models', name)
    out[file] = () => memoryModel(jest.requireActual(file).schema.methods, defaults, { unique })
  }
  return out
}

module.exports = { fakes }
