// FR-07 to FR-11: properties, leases, invites and the home-screen numbers
process.env.NODE_ENV = 'test'
const { useDb } = require('./helpers/useDb')
const { fakes } = require('./helpers/fakes')

const db = useDb({ fakes: fakes() })

const request = require('supertest')
const { createApp } = require('../src/app')
const { outbox } = require('../src/lib/mailer')
const { bus } = require('../src/lib/events')
const { signUp, lastLink } = require('./helpers/session')

const app = createApp()
const flat = { name: 'Flat 12', address: 'Building 45, Road 12, Juffair', type: 'flat', bedrooms: 2 }
const lease = { tenantEmail: 'sara@example.com', start: '2026-01-01', end: '2026-12-31', rent: 300, dueDay: 1 }

let khalid, sara, stranger
beforeEach(async () => {
  await db.reset()
  outbox.length = 0
  khalid = await signUp(app, { name: 'Khalid', email: 'khalid@example.com' })
  sara = await signUp(app, { name: 'Sara Ahmed', email: 'sara@example.com' })
  stranger = await signUp(app, { name: 'Someone Else', email: 'else@example.com' })
})

async function addFlat() {
  const res = await request(app).post('/api/properties').set(khalid.auth).send(flat).expect(201)
  return res.body.property
}
function invite(propertyId, body = lease) {
  return request(app).post(`/api/properties/${propertyId}/leases`).set(khalid.auth).send(body)
}

describe('properties (FR-07)', () => {
  test('a landlord adds a property and sees it in the list', async () => {
    const p = await addFlat()
    expect(p).toMatchObject({ name: 'Flat 12', type: 'flat', bedrooms: 2, lease: null })
    const list = await request(app).get('/api/properties').set(khalid.auth).expect(200)
    expect(list.body.properties.map((x) => x.name)).toEqual(['Flat 12'])
  })

  test('missing name and address are reported per field', async () => {
    const res = await request(app).post('/api/properties').set(khalid.auth).send({ type: 'castle' })
    expect(res.status).toBe(400)
    expect(Object.keys(res.body.error.details).sort()).toEqual(['address', 'name', 'type'])
  })

  test('other users cannot see, edit or delete it (they get 404)', async () => {
    const p = await addFlat()
    await request(app).get(`/api/properties/${p.id}`).set(stranger.auth).expect(404)
    await request(app).patch(`/api/properties/${p.id}`).set(stranger.auth).send({ name: 'Mine now' }).expect(404)
    await request(app).delete(`/api/properties/${p.id}`).set(stranger.auth).expect(404)
    const list = await request(app).get('/api/properties').set(stranger.auth)
    expect(list.body.properties).toEqual([])
  })

  test('the owner can rename it, and delete it while it has no lease', async () => {
    const p = await addFlat()
    const res = await request(app).patch(`/api/properties/${p.id}`).set(khalid.auth).send({ name: 'Flat 12A' }).expect(200)
    expect(res.body.property.name).toBe('Flat 12A')
    await request(app).delete(`/api/properties/${p.id}`).set(khalid.auth).expect(204)
  })

  test('needs a login', async () => {
    await request(app).get('/api/properties').expect(401)
  })
})

describe('leases and invites (FR-08, FR-09)', () => {
  test('creating a lease emails the tenant an invite and shows the property as invite sent', async () => {
    const p = await addFlat()
    const res = await invite(p.id)
    expect(res.status).toBe(201)
    expect(res.body.lease).toMatchObject({ status: 'pending', tenantEmail: 'sara@example.com', rent: 300, dueDay: 1 })
    expect(outbox.at(-1)).toMatchObject({ to: 'sara@example.com', subject: 'Khalid invited you to a lease on Tenancy' })
    expect(outbox.at(-1).text).toContain('/tenant/invite?token=')

    const again = await request(app).get(`/api/properties/${p.id}`).set(khalid.auth)
    expect(again.body.property.lease.status).toBe('pending')
  })

  test('checks dates, rent and due day', async () => {
    const p = await addFlat()
    const res = await invite(p.id, { tenantEmail: 'x', start: '2026-05-01', end: '2026-04-01', rent: 0, dueDay: 31 })
    expect(res.status).toBe(400)
    expect(Object.keys(res.body.error.details).sort()).toEqual(['dueDay', 'end', 'rent', 'tenantEmail'])
    const dates = await invite(p.id, { ...lease, start: '2026-05-01', end: '2026-04-01' })
    expect(dates.body.error.details.end).toBe('The end date must be after the start date')
  })

  test('a landlord cannot invite themselves', async () => {
    const p = await addFlat()
    const res = await invite(p.id, { ...lease, tenantEmail: 'khalid@example.com' })
    expect(res.status).toBe(400)
  })

  test('two open leases cannot cover the same dates', async () => {
    const p = await addFlat()
    await invite(p.id).expect(201)
    const res = await invite(p.id, { ...lease, tenantEmail: 'ali@example.com', start: '2026-06-01', end: '2027-05-31' })
    expect(res.status).toBe(409)
    await invite(p.id, { ...lease, tenantEmail: 'ali@example.com', start: '2027-01-01', end: '2027-12-31' }).expect(201)
  })

  test('a property with a lease cannot be deleted', async () => {
    const p = await addFlat()
    await invite(p.id).expect(201)
    await request(app).delete(`/api/properties/${p.id}`).set(khalid.auth).expect(409)
  })
})

describe('accepting and declining (FR-10)', () => {
  test('the invited tenant sees the details and accepts; the lease becomes active', async () => {
    const accepted = jest.fn()
    bus.on('lease:accepted', accepted)
    const p = await addFlat()
    await invite(p.id)
    const token = lastLink('tenant/invite')

    const view = await request(app).get(`/api/invites/${token}`).set(sara.auth).expect(200)
    expect(view.body.lease).toMatchObject({ landlordName: 'Khalid', rent: 300, property: { name: 'Flat 12' } })

    const res = await request(app).post(`/api/invites/${token}/accept`).set(sara.auth).expect(200)
    expect(res.body.lease).toMatchObject({ status: 'active', tenantName: 'Sara Ahmed' })
    expect(accepted).toHaveBeenCalledTimes(1)
    bus.off('lease:accepted', accepted)

    const mine = await request(app).get('/api/leases/mine').set(sara.auth)
    expect(mine.body.leases.map((l) => l.status)).toEqual(['active'])
    const forLandlord = await request(app).get(`/api/properties/${p.id}`).set(khalid.auth)
    expect(forLandlord.body.property.lease).toMatchObject({ status: 'active', tenantName: 'Sara Ahmed' })
  })

  test('someone else cannot open or accept the invite', async () => {
    const p = await addFlat()
    await invite(p.id)
    const token = lastLink('tenant/invite')
    await request(app).get(`/api/invites/${token}`).set(stranger.auth).expect(403)
    await request(app).post(`/api/invites/${token}/accept`).set(stranger.auth).expect(403)
  })

  test('an invite can be answered only once', async () => {
    const p = await addFlat()
    await invite(p.id)
    const token = lastLink('tenant/invite')
    await request(app).post(`/api/invites/${token}/decline`).set(sara.auth).expect(200)
    await request(app).post(`/api/invites/${token}/accept`).set(sara.auth).expect(404)
  })

  test('the invited tenant can also answer from the home screen, by lease id', async () => {
    const p = await addFlat()
    const created = await invite(p.id)
    const id = created.body.lease.id
    const mine = await request(app).get('/api/leases/mine').set(sara.auth)
    expect(mine.body.leases.map((l) => l.id)).toEqual([id])
    await request(app).get(`/api/invites/${id}`).set(stranger.auth).expect(403)
    await request(app).post(`/api/invites/${id}/accept`).set(sara.auth).expect(200)
    await request(app).post(`/api/invites/${id}/accept`).set(sara.auth).expect(404)
  })

  test('only the two parties can open the lease', async () => {
    const p = await addFlat()
    const created = await invite(p.id)
    const id = created.body.lease.id
    await request(app).get(`/api/leases/${id}`).set(khalid.auth).expect(200)
    await request(app).get(`/api/leases/${id}`).set(stranger.auth).expect(404)
  })

  test('resending the invite makes the old link stop working', async () => {
    const p = await addFlat()
    const created = await invite(p.id)
    const oldToken = lastLink('tenant/invite')
    await request(app).post(`/api/leases/${created.body.lease.id}/invite`).set(khalid.auth).expect(200)
    await request(app).get(`/api/invites/${oldToken}`).set(sara.auth).expect(404)
    await request(app).get(`/api/invites/${lastLink('tenant/invite')}`).set(sara.auth).expect(200)
  })
})

describe('home screens (FR-11)', () => {
  test('landlord numbers count properties, active leases, invites and vacant homes', async () => {
    const p = await addFlat()
    await request(app).post('/api/properties').set(khalid.auth).send({ ...flat, name: 'Villa 2', type: 'villa' })
    await invite(p.id)
    await request(app).post(`/api/invites/${lastLink('tenant/invite')}/accept`).set(sara.auth)
    const res = await request(app).get('/api/dashboard/landlord').set(khalid.auth).expect(200)
    expect(res.body).toMatchObject({ properties: 2, activeLeases: 1, pendingInvites: 0, vacant: 1 })
  })

  test('tenant numbers show the active lease and open invites', async () => {
    const p = await addFlat()
    await invite(p.id)
    let res = await request(app).get('/api/dashboard/tenant').set(sara.auth)
    expect(res.body).toMatchObject({ activeLeaseId: null, pendingInvites: 1 })
    await request(app).post(`/api/invites/${lastLink('tenant/invite')}/accept`).set(sara.auth)
    res = await request(app).get('/api/dashboard/tenant').set(sara.auth)
    expect(res.body.activeLeaseId).toEqual(expect.any(String))
  })
})
