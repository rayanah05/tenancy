// Emails for the important notifications: sent in the user's language, and only when email reminders are on
process.env.NODE_ENV = 'test'
const { useDb } = require('./helpers/useDb')
const { fakes } = require('./helpers/fakes')

const db = useDb({ fakes: fakes() })

const request = require('supertest')
const { createApp } = require('../src/app')
const { outbox } = require('../src/lib/mailer')
const { signUp, lastLink } = require('./helpers/session')
const RentMonth = require('../src/models/RentMonth')
const User = require('../src/models/User')

const app = createApp()

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100)])
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)])

let khalid, sara, propertyId, leaseId
beforeEach(async () => {
  await db.reset()
  outbox.length = 0
  khalid = await signUp(app, { name: 'Khalid', email: 'khalid@example.com' })
  sara = await signUp(app, { name: 'Sara Ahmed', email: 'sara@example.com' })
  const p = await request(app).post('/api/properties').set(khalid.auth).send({ name: 'Flat 12', address: 'Road 12, Juffair' })
  propertyId = p.body.property.id
  const created = await request(app).post(`/api/properties/${propertyId}/leases`).set(khalid.auth)
    .send({ tenantEmail: 'sara@example.com', start: '2027-01-01', end: '2027-12-31', rent: 300, dueDay: 5, signature: 'Khalid', agree: true })
    .expect(201)
  leaseId = created.body.lease.id
  const token = lastLink('tenant/invite')
  const view = await request(app).get(`/api/invites/${token}`).set(sara.auth)
  await request(app).post(`/api/invites/${token}/sign`).set(sara.auth)
    .send({ signature: 'Sara Ahmed', agree: true, hash: view.body.lease.contract.hash }).expect(200)
})

const mailsTo = (email) => outbox.filter((m) => m.to === email)
const january = async () => String((await RentMonth.find({ leaseId })).find((m) => m.month === '2027-01')._id)
const pay = async (monthId) => request(app).post(`/api/leases/${leaseId}/rent/${monthId}/proof`).set(sara.auth)
  .field('paidOn', '2026-12-01').attach('proof', PNG, { filename: 'proof.png', contentType: 'image/png' }).expect(200)
const setUser = async (email, values) => {
  const u = await User.findOne({ email })
  Object.assign(u, values)
  await u.save()
}

describe('notification emails', () => {
  test('the landlord is emailed when the tenant signs, with a button to the lease', async () => {
    const mail = mailsTo('khalid@example.com').find((m) => /signed the lease/.test(m.subject))
    expect(mail.subject).toBe('Sara Ahmed signed the lease for Flat 12')
    expect(mail.html).toContain(`/landlord/properties/${propertyId}/leases`)
  })

  test('rejected and confirmed rent are emailed to the tenant, in her language', async () => {
    await setUser('sara@example.com', { language: 'ar' })
    const monthId = await january()
    await pay(monthId)
    await request(app).post(`/api/leases/${leaseId}/rent/${monthId}/reject`).set(khalid.auth).send({ reason: 'المبلغ غير صحيح' }).expect(200)
    const rejected = mailsTo('sara@example.com').at(-1)
    expect(rejected.subject).toContain('رُفض إثبات دفع')
    expect(rejected.text).toContain('المبلغ غير صحيح')

    await pay(monthId)
    await request(app).post(`/api/leases/${leaseId}/rent/${monthId}/confirm`).set(khalid.auth).expect(200)
    const confirmed = mailsTo('sara@example.com').at(-1)
    expect(confirmed.subject).toContain('تم تأكيد إيجار')
    expect(confirmed.text).toContain('0001')
  })

    test('a repair update is emailed with its new status', async () => {
    const created = await request(app).post(`/api/leases/${leaseId}/requests`).set(sara.auth)
      .field('title', 'Kitchen tap is leaking').field('category', 'plumbing')
      .attach('photo', JPEG, { filename: 'tap.jpg', contentType: 'image/jpeg' }).expect(201)
    await request(app).patch(`/api/requests/${created.body.request.id}`).set(khalid.auth).send({ status: 'fixed' }).expect(200)
    const mail = mailsTo('sara@example.com').at(-1)
    expect(mail.subject).toBe('Repair request updated: Kitchen tap is leaking')
    expect(mail.text).toContain('is now: Fixed')
  })

  test('nothing is emailed when email reminders are off; the notification still arrives', async () => {
    await setUser('sara@example.com', { reminders: false })
    const before = mailsTo('sara@example.com').length
    const monthId = await january()
    await pay(monthId)
    await request(app).post(`/api/leases/${leaseId}/rent/${monthId}/confirm`).set(khalid.auth).expect(200)
    expect(mailsTo('sara@example.com')).toHaveLength(before)
    const notes = await request(app).get('/api/notifications').set(sara.auth)
    expect(notes.body.notifications[0].kind).toBe('rent_confirmed')
  })
})