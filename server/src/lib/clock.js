// One place to read the time, so tests can move it forward without breaking login tokens
module.exports = { now: () => Date.now() }
