const mongoose = require('mongoose')
const { mongoUri } = require('./config')

async function connect(uri = mongoUri) {
  mongoose.set('strictQuery', true)
  await mongoose.connect(uri)
  return mongoose.connection
}

module.exports = { connect }
