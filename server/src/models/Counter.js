// A running number, for example the next receipt number of one landlord.
// _id names the counter: 'receipt:<landlordId>'
const mongoose = require('mongoose')

const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
})

module.exports = mongoose.models.Counter || mongoose.model('Counter', schema)