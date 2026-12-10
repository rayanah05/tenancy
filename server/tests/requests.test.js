// FR-16 to FR-18: repair requests
process.env.NODE_ENV = 'test'
const { useDb } = require('./helpers/useDb')
const { fakes } = require('./helpers/fakes')

const db = useDb({ fakes: fakes() })

const request = require('supertest')
const { createApp } = require('../src/app')
const { outbox } = require('../src/lib/mailer')
const { signUp, lastLink } = require('./helpers/session')
const Lease = require('../src/models/Lease')

const app = createApp()

// Tiny files that really start like a JPEG and a PDF
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)])
const PDF = Buffer.from('%PDF-1.4 a tiny pdf')

let khalid, sara, stranger, propertyId, leaseId
beforeEach(async () => {
  await db.reset()
  outbox.length = 0
  khalid = await signUp(app, { name: 'Khalid', email: 'khalid@example.com' })
  sara = await signUp(app, { name: 'Sara Ahmed', email: 'sara@example.com' })
  stranger = await signUp(app, { name: 'Someone Else', email: 'else@example.com' })
  const p = await request(app).post('/api/properties').set(khalid.auth).send({ name: 'Flat 12', address: 'Road 12, Juffair' })
  propertyId = p.body.property.id
  // Khalid invites Sara and she signs
  const created = await request(app).post(`/api/properties/${propertyId}/leases`).set(khalid.auth)
    .send({ tenantEmail: 'sara@example.com', start: '2027-01-01', end: '2027-12-31', rent: 300, dueDay: 5, signature: 'Khalid', agree: true })
    .expect(201)
  leaseId = created.body.lease.id
  const token = lastLink('tenant/invite')
  const view = await request(app).get(`/api/invites/${token}`).set(sara.auth)
  await request(app).post(`/api/invites/${token}/sign`).set(sara.auth)
    .send({ signature: 'Sara Ahmed', agree: true, hash: view.body.lease.contract.hash }).expect(200)
})

const send = (who, { title = 'Kitchen tap is leaking', category = 'plumbing', description = 'Water drips all night', file = JPEG, name = 'tap.jpg', type = 'image/jpeg' } = {}) => {
  const req = request(app).post(`/api/leases/${leaseId}/requests`).set(who.auth)
    .field('title', title).field('category', category).field('description', description)
  return file ? req.attach('photo', file, { filename: name, contentType: type }) : req
}
const list = (who, query = '') => request(app).get(`/api/leases/${leaseId}/requests${query}`).set(who.auth)

describe('sending a repair request', () => {
  test('the tenant sends one with a photo; the landlord is told; both see it', async () => {
    const res = await send(sara).expect(201)
    expect(res.body.request).toMatchObject({ title: 'Kitchen tap is leaking', category: 'plumbing', status: 'new', reply: null })
    expect(res.body.request.history).toHaveLength(1)

    const notes = await request(app).get('/api/notifications').set(khalid.auth)
    expect(notes.body.notifications[0]).toMatchObject({
      kind: 'request_new', data: { title: 'Kitchen tap is leaking', name: 'Sara Ahmed' },
      link: `/landlord/properties/${propertyId}/requests/${res.body.request.id}`,
    })
    for (const who of [khalid, sara]) {
      const got = await list(who).expect(200)
      expect(got.body.requests.map((r) => r.id)).toEqual([res.body.request.id])
    }
    await list(stranger).expect(404)
  })

  test('the landlord and strangers cannot send one (404)', async () => {
    await send(khalid).expect(404)
    await send(stranger).expect(404)
  })

  test('checks the title, category, description and photo', async () => {
    expect((await send(sara, { title: '' })).status).toBe(400)
    expect((await send(sara, { title: 'x'.repeat(81) })).status).toBe(400)
    expect((await send(sara, { category: 'garden' })).status).toBe(400)
    expect((await send(sara, { description: 'x'.repeat(1001) })).status).toBe(400)
    expect((await send(sara, { file: null })).status).toBe(400)

    const pdf = await send(sara, { file: PDF, name: 'tap.pdf', type: 'application/pdf' })
    expect(pdf.status).toBe(400)
    expect(pdf.body.error.details.photo).toBe('Upload a PNG or JPEG file')
    expect((await send(sara, { file: Buffer.from('not a picture') })).status).toBe(400)
    expect((await send(sara, { file: Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]) })).status).toBe(400)
  })

  test('only on an active lease', async () => {
    const lease = await Lease.findById(leaseId)
    lease.status = 'ended'
    await lease.save()
    await send(sara).expect(409)
  })

  test('the list can be filtered by status, newest first', async () => {
    const first = (await send(sara, { title: 'First' }).expect(201)).body.request.id
    const second = (await send(sara, { title: 'Second' }).expect(201)).body.request.id
    expect((await list(khalid)).body.requests.map((r) => r.id)).toEqual([second, first])
    expect((await list(khalid, '?status=new')).body.requests).toHaveLength(2)
    expect((await list(khalid, '?status=fixed')).body.requests).toHaveLength(0)
    await list(khalid, '?status=broken').expect(400)
  })
})

describe('one repair request', () => {
  let id
  beforeEach(async () => {
    id = (await send(sara).expect(201)).body.request.id
  })
  const open = (who, reqId = id) => request(app).get(`/api/requests/${reqId}`).set(who.auth)
  const photo = (who) => request(app).get(`/api/requests/${id}/photo`).set(who.auth)
  const update = (who, body) => request(app).patch(`/api/requests/${id}`).set(who.auth).send(body)

  test('both sides open it with its history; others get 404', async () => {
    for (const who of [khalid, sara]) {
      const res = await open(who).expect(200)
      expect(res.body.request).toMatchObject({ id, title: 'Kitchen tap is leaking', status: 'new' })
      expect(res.body.request.history[0]).toMatchObject({ by: 'tenant', name: 'Sara Ahmed', status: 'new' })
    }
    await open(stranger).expect(404)
    await open(khalid, 'not-an-id').expect(404)
    await open(khalid, '0'.repeat(24)).expect(404)
  })

  test('both sides can see the photo; a stranger cannot', async () => {
    for (const who of [khalid, sara]) {
      const res = await photo(who).expect(200)
      expect(res.headers['content-type']).toMatch('image/jpeg')
      expect(res.headers['cache-control']).toBe('private, no-store')
    }
    await photo(stranger).expect(404)
  })

  test('the landlord updates the status and replies; the tenant is told and sees it', async () => {
    const res = await update(khalid, { status: 'inProgress', reply: 'A plumber comes on Sunday' }).expect(200)
    expect(res.body.request).toMatchObject({ status: 'inProgress', reply: 'A plumber comes on Sunday' })
    expect(res.body.request.history).toHaveLength(2)
    expect(res.body.request.history[1]).toMatchObject({ by: 'landlord', name: 'Khalid', status: 'inProgress', text: 'A plumber comes on Sunday' })

    const notes = await request(app).get('/api/notifications').set(sara.auth)
    expect(notes.body.notifications[0]).toMatchObject({
      kind: 'request_updated', propertyName: 'Flat 12', data: { title: 'Kitchen tap is leaking', status: 'inProgress' },
      link: `/tenant/lease/requests/${id}`,
    })

    await update(khalid, { status: 'fixed' }).expect(200)
    const mine = await list(sara)
    expect(mine.body.requests[0]).toMatchObject({ status: 'fixed', reply: 'A plumber comes on Sunday' })
  })

  test('only the landlord can update, with a valid status or a reply', async () => {
    await update(sara, { status: 'fixed' }).expect(404)
    await update(stranger, { status: 'fixed' }).expect(404)
    await update(khalid, {}).expect(400)
    await update(khalid, { reply: '   ' }).expect(400)
    await update(khalid, { status: 'broken' }).expect(400)
    await update(khalid, { reply: 'x'.repeat(501) }).expect(400)
    expect((await open(khalid)).body.request.status).toBe('new') // nothing changed
  })
})

describe('dashboard numbers', () => {
  test('both sides count the repair requests not fixed yet', async () => {
    const first = (await send(sara).expect(201)).body.request.id
    await send(sara, { title: 'Second' }).expect(201)
    await request(app).patch(`/api/requests/${first}`).set(khalid.auth).send({ status: 'fixed' }).expect(200)
    for (const [who, role] of [[khalid, 'landlord'], [sara, 'tenant']]) {
      const res = await request(app).get(`/api/dashboard/${role}`).set(who.auth).expect(200)
      expect(res.body.openRequests).toBe(1)
    }
  })
})