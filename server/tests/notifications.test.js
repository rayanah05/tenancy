// FR-20: in-app notifications for real lease events, seen only by their owner
process.env.NODE_ENV = 'test'
const { useDb } = require('./helpers/useDb')
const { fakes } = require('./helpers/fakes')

const db = useDb({ fakes: fakes() })

const request = require('supertest')
const { createApp } = require('../src/app')
const { outbox } = require('../src/lib/mailer')
const { signUp, lastLink } = require('./helpers/session')

const app = createApp()
const iso = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)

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

const invite = (email = 'sara@example.com') => request(app).post(`/api/properties/${propertyId}/leases`).set(khalid.auth)
  .send({ tenantEmail: email, start: '2026-01-01', end: iso(400), rent: 300, dueDay: 1, signature: 'Khalid', agree: true })
const list = (who, role) => request(app).get(`/api/notifications${role ? `?role=${role}` : ''}`).set(who.auth)
async function signInvite() {
  const token = lastLink('tenant/invite')
  const view = await request(app).get(`/api/invites/${token}`).set(sara.auth)
  await request(app).post(`/api/invites/${token}/sign`).set(sara.auth).send({ signature: 'Sara Ahmed', agree: true, hash: view.body.lease.contract.hash }).expect(200)
}

describe('invites', () => {
  test('a tenant with an account is told about the invite, with a link to open it', async () => {
    const created = await invite()
    const res = await list(sara)
    expect(res.status).toBe(200)
    expect(res.body.unread).toBe(1)
    expect(res.body.notifications[0]).toMatchObject({
      kind: 'invite_received', role: 'tenant', read: false, propertyName: 'Flat 12',
      data: { name: 'Khalid' }, link: `/tenant/invite?lease=${created.body.lease.id}`,
    })
  })

  test('nobody is notified when the invited email has no account yet', async () => {
    await invite('new.person@example.com').expect(201)
    for (const who of [khalid, sara, stranger]) expect((await list(who)).body.notifications).toHaveLength(0)
  })

  test('the landlord is told when the tenant signs', async () => {
    await invite()
    await signInvite()
    const res = await list(khalid)
    expect(res.body.notifications[0]).toMatchObject({ kind: 'invite_accepted', role: 'landlord', data: { name: 'Sara Ahmed' } })
    expect(res.body.notifications[0].link).toBe(`/landlord/properties/${propertyId}/leases`)
  })

  test('the landlord is told when the tenant declines', async () => {
    await invite()
    await request(app).post(`/api/invites/${lastLink('tenant/invite')}/decline`).set(sara.auth).expect(200)
    expect((await list(khalid)).body.notifications[0]).toMatchObject({ kind: 'invite_declined', data: { name: 'Sara Ahmed' } })
  })
})

describe('ending a lease early', () => {
  let leaseId
  beforeEach(async () => {
    leaseId = (await invite()).body.lease.id
    await signInvite()
  })
  const ending = (who, path, body) => request(app).post(`/api/leases/${leaseId}/ending${path}`).set(who.auth).send(body)

  test('each step tells the other side', async () => {
    await ending(sara, '', { reason: 'Moving out for work', date: iso(20), signature: 'Sara Ahmed' }).expect(200)
    expect((await list(khalid, 'landlord')).body.notifications[0]).toMatchObject({ kind: 'ending_requested', data: { name: 'Sara Ahmed', date: iso(20) } })

    await ending(khalid, '/respond', { action: 'counter', date: iso(30), signature: 'Khalid' }).expect(200)
    expect((await list(sara, 'tenant')).body.notifications[0]).toMatchObject({ kind: 'ending_answered', data: { action: 'countered', date: iso(30) } })

    await ending(sara, '/respond', { action: 'agree', signature: 'Sara Ahmed' }).expect(200)
    expect((await list(khalid, 'landlord')).body.notifications[0]).toMatchObject({ kind: 'ending_answered', data: { action: 'agreed' } })
  })

  test('withdrawing a request tells the other side', async () => {
    await ending(sara, '', { reason: 'Moving out for work', date: iso(20), signature: 'Sara Ahmed' }).expect(200)
    await ending(sara, '/withdraw', {}).expect(200)
    expect((await list(khalid)).body.notifications[0]).toMatchObject({ kind: 'ending_withdrawn', data: { name: 'Sara Ahmed' } })
  })

  test('notice after a decline tells the other side', async () => {
    await ending(sara, '', { reason: 'Moving out for work', date: iso(20), signature: 'Sara Ahmed' }).expect(200)
    await ending(khalid, '/respond', { action: 'decline' }).expect(200)
    expect((await list(sara)).body.notifications[0]).toMatchObject({ kind: 'ending_answered', data: { action: 'declined' } })
    await ending(sara, '/notice', { reason: 'Moving out for work', date: iso(40), signature: 'Sara Ahmed' }).expect(200)
    expect((await list(khalid)).body.notifications[0]).toMatchObject({ kind: 'ending_notice', data: { date: iso(40) } })
  })
})

describe('reading', () => {
  beforeEach(async () => { await invite(); await signInvite() })

  test('one notification is marked read only by its owner', async () => {
    const n = (await list(khalid)).body.notifications[0]
    await request(app).post(`/api/notifications/${n.id}/read`).set(stranger.auth).expect(404)
    await request(app).post(`/api/notifications/${n.id}/read`).set(sara.auth).expect(404)
    const res = await request(app).post(`/api/notifications/${n.id}/read`).set(khalid.auth).expect(200)
    expect(res.body.notification.read).toBe(true)
    expect((await list(khalid)).body.unread).toBe(0)
  })

  test('read-all only touches the caller\'s own, and can be limited to one role', async () => {
    await request(app).post('/api/notifications/read-all').set(sara.auth).send({ role: 'landlord' }).expect(200)
    expect((await list(sara)).body.unread).toBe(1)
    const res = await request(app).post('/api/notifications/read-all').set(sara.auth).send({}).expect(200)
    expect(res.body.updated).toBe(1)
    expect((await list(sara)).body.unread).toBe(0)
    expect((await list(khalid)).body.unread).toBe(1)
  })

  test('the role filter and bad input', async () => {
    expect((await list(sara, 'landlord')).body.notifications).toHaveLength(0)
    expect((await list(sara, 'tenant')).body.notifications).toHaveLength(1)
    await request(app).get('/api/notifications?role=admin').set(sara.auth).expect(400)
    await request(app).post('/api/notifications/not-an-id/read').set(sara.auth).expect(400)
    await request(app).get('/api/notifications').expect(401)
  })
})

describe('safety', () => {
  test('a failed notification never breaks the action that caused it', async () => {
    const Notification = require('../src/models/Notification')
    const spy = jest.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('database down'))
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {})
    await invite().expect(201)
    expect(spy).toHaveBeenCalled()
    spy.mockRestore(); quiet.mockRestore()
  })
})
