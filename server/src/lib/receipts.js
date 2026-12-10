// Issues receipts with a running number per landlord: 0001, 0002…
const Receipt = require('../models/Receipt')
const Counter = require('../models/Counter')
const Property = require('../models/Property')
const User = require('../models/User')
const clock = require('./clock')

// Adds 1 to the landlord's counter and returns the new number.
// The first time, the counter does not exist yet, so it is created at 1.
async function nextReceiptNo(landlordId) {
  const _id = `receipt:${landlordId}`
  const res = await Counter.updateOne({ _id }, { $inc: { seq: 1 } })
  if (!res.matchedCount) {
    try {
      await Counter.create({ _id, seq: 1 })
      return 1
    } catch (err) {
      if (err.code !== 11000) throw err
      // Another confirm created it at the same moment: just add 1
      await Counter.updateOne({ _id }, { $inc: { seq: 1 } })
    }
  }
  return (await Counter.findById(_id)).seq
}

// Creates the receipt for a confirmed rent month
async function issueReceipt(month, lease) {
  const [property, landlord, tenant] = await Promise.all([
    Property.findById(lease.propertyId), User.findById(lease.landlordId), User.findById(lease.tenantId),
  ])
  return Receipt.create({
    receiptNo: await nextReceiptNo(lease.landlordId),
    leaseId: lease._id,
    rentMonthId: month._id,
    landlordId: lease.landlordId,
    tenantId: lease.tenantId,
    propertyName: property ? property.name : '',
    propertyAddress: property ? property.address : '',
    landlordName: landlord ? landlord.name : '',
    tenantName: tenant ? tenant.name : '',
    month: month.month,
    amount: month.amount,
    paidOn: month.proof ? month.proof.paidOn : undefined,
    issuedAt: new Date(clock.now()),
  })
}

module.exports = { issueReceipt, nextReceiptNo }