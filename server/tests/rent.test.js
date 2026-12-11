// FR-12, FR-13: rent months and payment proof
process.env.NODE_ENV = 'test'
const { useDb } = require('./helpers/useDb')
const { fakes } = require('./helpers/fakes')

const db = useDb({ fakes: fakes() })

const request = require('supertest')
const { createApp } = require('../src/app')
const { outbox } = require('../src/lib/mailer')
const { signUp, lastLink } = require('./helpers/session')
const RentMonth = require('../src/models/RentMonth')
const Lease = require('../src/models/Lease')
const { createMonths } = require('../src/lib/rent')
const { issueReceipt } = require('../src/lib/receipts')
const app = createApp()

// A tiny file that really starts like a PNG
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100)])

let khalid, sara, stranger, propertyId
beforeEach(async () => {
  await db.reset()
  outbox.length = 0
  khalid = await signUp(app, { name: 'Khalid', email: 'khalid@example.com' })
  sara = await signUp(app, { name: 'Sara Ahmed', email: 'sara@example.com' })
  stranger = await signUp(app, { name: 'Someone Else', email: 'else@example.com' })
  const p = await request(app).post('/api/properties').set(khalid.auth).send({ name: 'Flat 12', address: 'Road 12, Juffair' })
  propertyId = p.body.property.id
})

// The landlord invites Sara and she signs
async function signedLease() {
  const created = await request(app).post(`/api/properties/${propertyId}/leases`).set(khalid.auth)
    .send({ tenantEmail: 'sara@example.com', start: '2027-01-01', end: '2027-12-31', rent: 300, dueDay: 5, signature: 'Khalid', agree: true })
    .expect(201)
  const token = lastLink('tenant/invite')
  const view = await request(app).get(`/api/invites/${token}`).set(sara.auth)
  await request(app).post(`/api/invites/${token}/sign`).set(sara.auth)
    .send({ signature: 'Sara Ahmed', agree: true, hash: view.body.lease.contract.hash }).expect(200)
  return created.body.lease.id
}

const monthsOf = async (leaseId) => (await RentMonth.find({ leaseId })).sort((a, b) => a.month.localeCompare(b.month))

describe('rent months', () => {
  test('signing creates one month for each month of the lease, due on dueDay', async () => {
    const leaseId = await signedLease()
    const months = await monthsOf(leaseId)
    expect(months).toHaveLength(12)
    expect(months[0].month).toBe('2027-01')
    expect(months[11].month).toBe('2027-12')
    expect(new Date(months[0].dueDate).toISOString().slice(0, 10)).toBe('2027-01-05')
    expect(months[0].amount).toBe(300)
    expect(months[0].status).toBe('due')
  })

  test('an active lease signed before rent months existed gets its months when rent is first opened', async () => {
    const leaseId = await signedLease()
    for (const m of await RentMonth.find({ leaseId })) await m.deleteOne() // like a lease signed before this feature
    const res = await request(app).get(`/api/leases/${leaseId}/rent`).set(sara.auth).expect(200)
    expect(res.body.months).toHaveLength(12)
    expect(new Date(res.body.nextDue).toISOString().slice(0, 10)).toBe('2027-01-05')
    // Opening it again adds nothing
    await request(app).get(`/api/leases/${leaseId}/rent`).set(khalid.auth).expect(200)
    expect(await monthsOf(leaseId)).toHaveLength(12)
  })

  test('the tenant home screen also fills in missing months', async () => {
    const leaseId = await signedLease()
    for (const m of await RentMonth.find({ leaseId })) await m.deleteOne()
    const res = await request(app).get('/api/dashboard/tenant').set(sara.auth).expect(200)
    expect(new Date(res.body.nextDue).toISOString().slice(0, 10)).toBe('2027-01-05')
    expect(await monthsOf(leaseId)).toHaveLength(12)
  })

  test('running it twice does not make duplicates', async () => {
    const leaseId = await signedLease()
    await createMonths(await Lease.findById(leaseId))
    expect(await monthsOf(leaseId)).toHaveLength(12)
  })

  test('ending early removes the unpaid months due after the new end', async () => {
    const leaseId = await signedLease()
    const ending = (who, path, body) => request(app).post(`/api/leases/${leaseId}/ending${path}`).set(who.auth).send(body)
    // Sara asks to leave on 20 June 2027 and Khalid agrees
    await ending(sara, '', { reason: 'Moving out for work', date: '2027-06-20', signature: 'Sara Ahmed' }).expect(200)
    await ending(khalid, '/respond', { action: 'agree', signature: 'Khalid' }).expect(200)

    const months = await monthsOf(leaseId)
    expect(months.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'])
  })
})

describe('payment proof', () => {
  let leaseId, januaryId
  beforeEach(async () => {
    leaseId = await signedLease()
        januaryId = String((await monthsOf(leaseId))[0]._id)
  })
  const rent = (who) => request(app).get(`/api/leases/${leaseId}/rent`).set(who.auth)
  const upload = (who, { file = PNG, name = 'proof.png', type = 'image/png', paidOn = '2026-12-01', reference = 'TRX123' } = {}) =>
    request(app).post(`/api/leases/${leaseId}/rent/${januaryId}/proof`).set(who.auth)
      .field('paidOn', paidOn).field('reference', reference)
      .attach('proof', file, { filename: name, contentType: type })

  test('both sides see the months, newest first; a stranger gets 404', async () => {
    for (const who of [khalid, sara]) {
      const res = await rent(who).expect(200)
      expect(res.body.months).toHaveLength(12)
      expect(res.body.months[0].month).toBe('2027-12')
      expect(res.body.nextAmount).toBe(300)
      expect(res.body.toReview).toBe(0)
    }
    await rent(stranger).expect(404)
  })

  test('the tenant uploads proof, the landlord is told, and both can open the file', async () => {
    const res = await upload(sara).expect(200)
    expect(res.body.month).toMatchObject({ status: 'proofUploaded', proof: { reference: 'TRX123' } })
    expect((await rent(khalid)).body.toReview).toBe(1)

    const notes = await request(app).get('/api/notifications').set(khalid.auth)
    expect(notes.body.notifications[0]).toMatchObject({ kind: 'rent_proof_uploaded', data: { name: 'Sara Ahmed', month: '2027-01' } })

    for (const who of [khalid, sara]) {
      const file = await request(app).get(`/api/leases/${leaseId}/rent/${januaryId}/proof`).set(who.auth).expect(200)
      expect(file.headers['content-type']).toMatch('image/png')
      expect(file.headers['cache-control']).toBe('private, no-store')
    }
    await request(app).get(`/api/leases/${leaseId}/rent/${januaryId}/proof`).set(stranger.auth).expect(404)
  })

  test('the landlord and strangers cannot upload (404)', async () => {
    await upload(khalid).expect(404)
    await upload(stranger).expect(404)
  })

  test('checks the date, the reference and that a file is attached', async () => {
    expect((await upload(sara, { paidOn: 'yesterday' })).status).toBe(400)
    expect((await upload(sara, { paidOn: '2099-01-01' })).status).toBe(400)
    expect((await upload(sara, { reference: 'x'.repeat(41) })).status).toBe(400)
    const noFile = await request(app).post(`/api/leases/${leaseId}/rent/${januaryId}/proof`).set(sara.auth).field('paidOn', '2026-12-01')
    expect(noFile.status).toBe(400)
  })

  test('refuses a fake image and a file over 5 MB', async () => {
    const fake = await upload(sara, { file: Buffer.from('hello, I am not a picture') })
    expect(fake.status).toBe(400)
    expect(fake.body.error.details.proof).toBe('Upload a PNG, JPEG or PDF file')

    const big = await upload(sara, { file: Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]) })
    expect(big.status).toBe(400)
    expect(big.body.error.details.proof).toBe('The file is larger than 5 MB')
  })

  test('cannot upload again while the proof is waiting for review', async () => {
    await upload(sara).expect(200)
    await upload(sara).expect(409)
  })
})

describe('receipt numbers', () => {
  test('each landlord gets 0001, then 0002', async () => {
    const leaseId = await signedLease()
    const lease = await Lease.findById(leaseId)
    const [jan, feb] = await monthsOf(leaseId)
    jan.proof = { paidOn: new Date('2026-12-01') }
    feb.proof = { paidOn: new Date('2026-12-02') }

    const first = await issueReceipt(jan, lease)
    const second = await issueReceipt(feb, lease)
    expect(first.toPublic()).toMatchObject({ no: '0001', month: '2027-01', amount: 300, landlordName: 'Khalid', tenantName: 'Sara Ahmed', propertyName: 'Flat 12' })
    expect(second.toPublic().no).toBe('0002')
  })
})

describe('reviewing proof', () => {
  let leaseId, monthIds
  beforeEach(async () => {
    leaseId = await signedLease()
    monthIds = (await monthsOf(leaseId)).map((m) => String(m._id)) // January first
  })
  const base = () => `/api/leases/${leaseId}/rent`
  const pay = (monthId, paidOn = '2026-12-01') => request(app).post(`${base()}/${monthId}/proof`).set(sara.auth)
    .field('paidOn', paidOn).attach('proof', PNG, { filename: 'proof.png', contentType: 'image/png' })
  const confirm = (who, monthId) => request(app).post(`${base()}/${monthId}/confirm`).set(who.auth)
  const reject = (who, monthId, body) => request(app).post(`${base()}/${monthId}/reject`).set(who.auth).send(body)
  const latest = async (who) => (await request(app).get('/api/notifications').set(who.auth)).body.notifications[0]

  test('the landlord confirms: paid, receipt 0001, and the tenant is told', async () => {
    await pay(monthIds[0]).expect(200)
    const res = await confirm(khalid, monthIds[0]).expect(200)
    expect(res.body.month).toMatchObject({ status: 'paid', paidLate: false })
    expect(res.body.receipt).toMatchObject({ no: '0001', month: '2027-01', amount: 300 })
    expect(res.body.month.receiptId).toBe(res.body.receipt.id)
    expect(await latest(sara)).toMatchObject({ kind: 'rent_confirmed', data: { month: '2027-01', receiptNo: '0001' } })
  })

  test('confirming two months gives receipts 0001 and 0002 in order', async () => {
    await pay(monthIds[0]).expect(200)
    await pay(monthIds[1]).expect(200)
    expect((await confirm(khalid, monthIds[0])).body.receipt.no).toBe('0001')
    expect((await confirm(khalid, monthIds[1])).body.receipt.no).toBe('0002')
  })

  test('a payment made after the due date is marked as paid late', async () => {
    // Move January's due date into the past, so a payment on 1 Dec 2026 is late
    const jan = await RentMonth.findById(monthIds[0])
    jan.dueDate = new Date('2026-11-05T00:00:00Z')
    await jan.save()
    await pay(monthIds[0], '2026-12-01').expect(200)
    expect((await confirm(khalid, monthIds[0])).body.month.paidLate).toBe(true)
  })

  test('the landlord rejects with a reason; the tenant is told and can upload again', async () => {
    await pay(monthIds[0]).expect(200)
    expect((await reject(khalid, monthIds[0], {})).status).toBe(400)
    expect((await reject(khalid, monthIds[0], { reason: '   ' })).status).toBe(400)
    expect((await reject(khalid, monthIds[0], { reason: 'x'.repeat(301) })).status).toBe(400)

    const res = await reject(khalid, monthIds[0], { reason: 'The amount on the slip is wrong' }).expect(200)
    expect(res.body.month).toMatchObject({ status: 'rejected', rejectReason: 'The amount on the slip is wrong' })
    expect(await latest(sara)).toMatchObject({ kind: 'rent_rejected', data: { reason: 'The amount on the slip is wrong' } })
    await pay(monthIds[0]).expect(200)
  })

  test('only the landlord can review, and only when proof is waiting', async () => {
    await confirm(khalid, monthIds[0]).expect(409) // no proof yet
    await pay(monthIds[0]).expect(200)
    await confirm(sara, monthIds[0]).expect(404)
    await confirm(stranger, monthIds[0]).expect(404)
    await reject(sara, monthIds[0], { reason: 'No' }).expect(404)
    await reject(stranger, monthIds[0], { reason: 'No' }).expect(404)
    await confirm(khalid, monthIds[0]).expect(200)
    await confirm(khalid, monthIds[0]).expect(409) // already confirmed
  })
})

describe('receipts', () => {
  let leaseId, receiptId
  // Sara pays January and February, and Khalid confirms both
  beforeEach(async () => {
    leaseId = await signedLease()
    const [jan, feb] = (await monthsOf(leaseId)).map((m) => String(m._id))
    for (const monthId of [jan, feb]) {
      await request(app).post(`/api/leases/${leaseId}/rent/${monthId}/proof`).set(sara.auth)
        .field('paidOn', '2026-12-01').attach('proof', PNG, { filename: 'proof.png', contentType: 'image/png' }).expect(200)
      const res = await request(app).post(`/api/leases/${leaseId}/rent/${monthId}/confirm`).set(khalid.auth).expect(200)
      receiptId = res.body.receipt.id // ends as February's receipt
    }
  })
  const list = (who) => request(app).get(`/api/leases/${leaseId}/receipts`).set(who.auth)
  const one = (who, id = receiptId) => request(app).get(`/api/receipts/${id}`).set(who.auth)

  test('both sides see the lease receipts, newest first; a stranger gets 404', async () => {
    for (const who of [khalid, sara]) {
      const res = await list(who).expect(200)
      expect(res.body.receipts.map((r) => r.no)).toEqual(['0002', '0001'])
    }
    await list(stranger).expect(404)
  })

  test('one receipt opens only for its landlord and tenant', async () => {
    for (const who of [khalid, sara]) {
      const res = await one(who).expect(200)
      expect(res.body.receipt).toMatchObject({
        no: '0002', month: '2027-02', amount: 300,
        landlordName: 'Khalid', tenantName: 'Sara Ahmed', propertyName: 'Flat 12', propertyAddress: 'Road 12, Juffair',
      })
    }
    await one(stranger).expect(404)
    await one(khalid, 'not-an-id').expect(404)
    await one(khalid, '0'.repeat(24)).expect(404)
  })

  test('old receipts keep the names they were issued with', async () => {
    const User = require('../src/models/User')
    const u = await User.findOne({ email: 'sara@example.com' })
    u.name = 'Sara A.'
    await u.save()
    expect((await one(khalid)).body.receipt.tenantName).toBe('Sara Ahmed')
  })
})
describe('rent due reminders', () => {
  const DAY = 24 * 60 * 60 * 1000
  let leaseId
  beforeEach(async () => { leaseId = await signedLease() })

  // Moves a month's due date to a number of days from now
  async function dueIn(index, days) {
    const m = (await monthsOf(leaseId))[index]
    m.dueDate = new Date(Date.now() + days * DAY)
    await m.save()
    return m
  }
  const reminders = async (who) => (await request(app).get('/api/notifications').set(who.auth)).body.notifications
    .filter((n) => n.kind === 'rent_due')

  test('a month due within 3 days gets one reminder, only once', async () => {
    const jan = await dueIn(0, 2)
    const first = await reminders(sara)
    expect(first).toHaveLength(1)
    expect(first[0]).toMatchObject({
      role: 'tenant', link: '/tenant/lease/pay',
      data: { month: '2027-01', amount: 300, date: new Date(jan.dueDate).toISOString().slice(0, 10) },
    })
    expect(await reminders(sara)).toHaveLength(1) // opening again adds nothing
  })

  test('no reminder for months further away, already paid or for the landlord', async () => {
    await dueIn(0, 10)
    const feb = await dueIn(1, 1)
    feb.status = 'paid'
    await feb.save()
    expect(await reminders(sara)).toHaveLength(0)
    expect(await reminders(khalid)).toHaveLength(0)
  })
})

describe('dashboard numbers', () => {
  const pay = (leaseId, m) => request(app).post(`/api/leases/${leaseId}/rent/${m._id}/proof`).set(sara.auth)
    .field('paidOn', '2026-12-01').attach('proof', PNG, { filename: 'proof.png', contentType: 'image/png' }).expect(200)

  test('landlord: proof to review, late months and rent collected this month', async () => {
    const leaseId = await signedLease()
    const [jan, feb, mar] = await monthsOf(leaseId)
    jan.dueDate = new Date('2026-11-05T00:00:00Z') // makes January late
    await jan.save()
    await pay(leaseId, feb)
    await pay(leaseId, mar)
    await request(app).post(`/api/leases/${leaseId}/rent/${mar._id}/confirm`).set(khalid.auth).expect(200)

    const late = (await monthsOf(leaseId)).filter((m) => m.currentStatus() === 'late').length
    expect(late).toBeGreaterThanOrEqual(1)
    const res = await request(app).get('/api/dashboard/landlord').set(khalid.auth).expect(200)
    expect(res.body).toMatchObject({ properties: 1, rentToReview: 1, lateMonths: late, collectedThisMonth: 300 })
  })

  test('tenant: the next month to pay', async () => {
    const leaseId = await signedLease()
    const [jan] = await monthsOf(leaseId)
    jan.dueDate = new Date('2026-11-05T00:00:00Z')
    await jan.save()
    const res = await request(app).get('/api/dashboard/tenant').set(sara.auth).expect(200)
    expect(res.body).toMatchObject({ nextAmount: 300, nextStatus: 'late' })
    expect(new Date(res.body.nextDue).toISOString().slice(0, 10)).toBe('2026-11-05')
  })
})