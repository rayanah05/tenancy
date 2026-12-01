// Entry point: connect to MongoDB, then start listening.
const { createApp } = require('./app')
const { connect } = require('./db')
const { port, env } = require('./config')

connect()
  .then(() => {
    createApp().listen(port, () => console.log(`Tenancy API (${env}) on port ${port}`))
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message)
    process.exit(1)
  })
