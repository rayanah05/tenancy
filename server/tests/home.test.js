// FR-11: the extra home-screen data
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

const app = createApp()

const DAY = 24 * 60 * 60 * 1000
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100)])
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)])
// A lease running from the 1st of this month for a year, so "this month" always has rent
const now = new Date()
const thisMonth = now.toISOString().slice(0, 7)
const start = `${thisMonth}-01`
const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 12, 0)).toISOString().slice(0, 10)
const today = now.toISOString().slice(0, 10)

let khalid, sara, propertyId, leaseId
beforeEach(async () => {
  await db.reset()
  outbox.length = 0
  khalid = await signUp(app, { name: 'Khalid', email: 'khalid@example.com' })
  sara = await signUp(app, { name: 'Sara Ahmed', email: 'sara@example.com' })
  const p = await request(app).post('/api/properties').set(khalid.auth).send({ name: 'Flat 12', address: 'Road 12, Juffair' })
  propertyId = p.body.property.id
  const created = await request(app).post(`/api/properties/${propertyId}/leases`).set(khalid.auth)
    .send({ tenantEmail: 'sara@example.com', start, end, rent: 300, dueDay: 28, signature: 'Khalid', agree: true })
    .expect(201)
  leaseId = created.body.lease.id
  const token = lastLink('tenant/invite')
  const view = await request(app).get(`/api/invites/${token}`).set(sara.auth)
  await request(app).post(`/api/invites/${token}/sign`).set(sara.auth)
    .send({ signature: 'Sara Ahmed', agree: true, hash: view.body.lease.contract.hash }).expect(200)
})

const landlordHome = async () => (await request(app).get('/api/dashboard/landlord').set(khalid.auth).expect(200)).body
const tenantHome = async () => (await request(app).get('/api/dashboard/tenant').set(sara.auth).expect(200)).body
const monthRow = async (month) => (await RentMonth.find({ leaseId })).find((m) => m.month === month)
const pay = (monthId) => request(app).post(`/api/leases/${leaseId}/rent/${monthId}/proof`).set(sara.auth)
  .field('paidOn', today).attach('proof', PNG, { filename: 'proof.png', contentType: 'image/png' }).expect(200)
const confirm = (monthId) => request(app).post(`/api/leases/${leaseId}/rent/${monthId}/confirm`).set(khalid.auth).expect(200)

describe('landlord home', () => {
  test('this month: expected, then proof to review, then collected after confirming', async () => {
    let home = await landlordHome()
    expect(home.thisMonth).toMatchObject({ month: thisMonth, expected: 300, collected: 0 })
    expect(home.thisMonth.unpaid).toHaveLength(1)
    expect(home.thisMonth.unpaid[0].property).toBe('Flat 12')

    const m = await monthRow(thisMonth)
    await pay(m._id)
    home = await landlordHome()
    expect(home.actions).toContainEqual(expect.objectContaining({ kind: 'proof', property: 'Flat 12', month: thisMonth }))

    await confirm(m._id)
    home = await landlordHome()
    expect(home.thisMonth).toMatchObject({ expected: 300, collected: 300, unpaid: [] })
    expect(home.actions.filter((a) => a.kind === 'proof')).toHaveLength(0)
  })

  test('late rent and new repair requests need action', async () => {
    const m = await monthRow(thisMonth)
    m.dueDate = new Date(now.getTime() - 10 * DAY)
    await m.save()
    await request(app).post(`/api/leases/${leaseId}/requests`).set(sara.auth)
      .field('title', 'Kitchen tap is leaking').field('category', 'plumbing')
      .attach('photo', JPEG, { filename: 'tap.jpg', contentType: 'image/jpeg' }).expect(201)

    const home = await landlordHome()
    const late = home.actions.find((a) => a.kind === 'late')
    expect(late).toMatchObject({ property: 'Flat 12', month: thisMonth })
    expect(late.days).toBeGreaterThanOrEqual(9)
    expect(home.actions).toContainEqual(expect.objectContaining({ kind: 'request', title: 'Kitchen tap is leaking', property: 'Flat 12' }))
  })
})

describe('leases ending soon', () => {
  test('a lease ending within 60 days shows for both sides; one further away does not', async () => {
    const lease = await Lease.findById(leaseId)
    lease.end = new Date(now.getTime() + 30 * DAY)
    await lease.save()
    const l = (await landlordHome()).endingSoon
    expect(l).toHaveLength(1)
    expect(l[0]).toMatchObject({ property: 'Flat 12', link: `/landlord/properties/${propertyId}/leases` })
    expect(l[0].days).toBeGreaterThanOrEqual(29)
    expect((await tenantHome()).endingSoon).toHaveLength(1)

    lease.end = new Date(now.getTime() + 90 * DAY)
    await lease.save()
    expect((await landlordHome()).endingSoon).toHaveLength(0)
    expect((await tenantHome()).endingSoon).toHaveLength(0)
  })
})

describe('tenant home', () => {
  test('on-time record counts paid months and the ones paid on time', async () => {
    expect((await tenantHome()).onTime).toEqual({ paid: 0, onTime: 0 })
    const months = (await RentMonth.find({ leaseId })).sort((a, b) => a.month.localeCompare(b.month))

    // Paid before its due date: on time
    months[0].dueDate = new Date(now.getTime() + 5 * DAY)
    await months[0].save()
    await pay(months[0]._id)
    await confirm(months[0]._id)
    expect((await tenantHome()).onTime).toEqual({ paid: 1, onTime: 1 })

    // Paid after its due date: late
    months[1].dueDate = new Date(now.getTime() - 5 * DAY)
    await months[1].save()
    await pay(months[1]._id)
    await confirm(months[1]._id)
    expect((await tenantHome()).onTime).toEqual({ paid: 2, onTime: 1 })
  })
})


describe('property card', () => {
  test('the lease on a property shows its rent status and open repairs', async () => {
    const card = async () => (await request(app).get(`/api/properties/${propertyId}`).set(khalid.auth).expect(200)).body.property.lease
    const m = await monthRow(thisMonth)
    m.dueDate = new Date(now.getTime() + 5 * DAY) // due soon, not late
    await m.save()
    expect(await card()).toMatchObject({ rentStatus: 'due', openRequests: 0 })

    await pay(m._id)
    expect((await card()).rentStatus).toBe('proofUploaded')
    await confirm(m._id)
    expect((await card()).rentStatus).toBe('paid')

    await request(app).post(`/api/leases/${leaseId}/requests`).set(sara.auth)
      .field('title', 'Kitchen tap is leaking').field('category', 'plumbing')
      .attach('photo', JPEG, { filename: 'tap.jpg', contentType: 'image/jpeg' }).expect(201)
    expect((await card()).openRequests).toBe(1)
  })
})
