// A tiny event bus so the two halves of the API stay separate.
// Rayana's lease code emits 'lease:accepted'; Shahd's rent code listens and creates the rent months (FR-12).
const { EventEmitter } = require('events')

const bus = new EventEmitter()

// Run every listener and wait for them (so the API answers only after rent months exist)
async function emitAsync(name, payload) {
  for (const fn of bus.listeners(name)) await fn(payload)
}

module.exports = { bus, emitAsync }
