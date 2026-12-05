// FR-22: ending a lease early. Talk first, both agree; otherwise notice after a decline or 7 days of silence.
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

let khalid, sara, stranger, leaseId
beforeEach(async () => {
  await db.reset()
  outbox.length = 0
  khalid = await signUp(app, { name: 'Khalid', email: 'khalid@example.com' })
  sara = await signUp(app, { name: 'Sara Ahmed', email: 'sara@example.com' })
  stranger = await signUp(app, { name: 'Someone Else', email: 'else@example.com' })
  const p = await request(app).post('/api/properties').set(khalid.auth).send({ name: 'Flat 12', address: 'Road 12, Juffair' })
  const created = await request(app).post(`/api/properties/${p.body.property.id}/leases`).set(khalid.auth)
    .send({ tenantEmail: 'sara@example.com', start: '2026-01-01', end: iso(400), rent: 300, dueDay: 1, signature: 'Khalid', agree: true })
  leaseId = created.body.lease.id
  const token = lastLink('tenant/invite')
  const view = await request(app).get(`/api/invites/${token}`).set(sara.auth)
  await request(app).post(`/api/invites/${token}/sign`).set(sara.auth).send({ signature: 'Sara Ahmed', agree: true, hash: view.body.lease.contract.hash }).expect(200)
})

const ask = (who, body) => request(app).post(`/api/leases/${leaseId}/ending`).set(who.auth).send(body)
const respond = (who, body) => request(app).post(`/api/leases/${leaseId}/ending/respond`).set(who.auth).send(body)
const notice = (who, body) => request(app).post(`/api/leases/${leaseId}/ending/notice`).set(who.auth).send(body)
const lease = async () => (await request(app).get(`/api/leases/${leaseId}`).set(khalid.auth)).body.lease

describe('asking to end early', () => {
  test('the tenant asks with a reason, a date and a signature; nothing ends yet and the landlord is emailed', async () => {
    const res = await ask(sara, { reason: 'Moving to Muharraq for work', date: iso(20), signature: 'Sara Ahmed' })
    expect(res.status).toBe(200)
    expect(res.body.lease.status).toBe('active')
    expect(res.body.lease.ending).toMatchObject({ status: 'requested', awaiting: 'landlord', requestedBy: 'tenant', reason: 'Moving to Muharraq for work' })
    expect(outbox.at(-1)).toMatchObject({ to: 'khalid@example.com' })
    expect(outbox.at(-1).subject).toContain('asked to end the lease early')
  })

  test('needs a reason, a valid date and the right name', async () => {
    const res = await ask(sara, { reason: 'x', date: iso(-3), signature: 'Sara Ahmed' })
    expect(res.status).toBe(400)
    expect(res.body.error.details.reason).toBeDefined()
    const past = await ask(sara, { reason: 'Moving out', date: iso(-3), signature: 'Sara Ahmed' })
    expect(past.body.error.details.date).toBeDefined()
    const name = await ask(sara, { reason: 'Moving out', date: iso(20), signature: 'Khalid' })
    expect(name.body.error.details.signature).toBeDefined()
  })

  test('only one open request at a time, and strangers cannot touch it', async () => {
    await ask(sara, { reason: 'Moving out', date: iso(20), signature: 'Sara Ahmed' }).expect(200)
    await ask(khalid, { reason: 'Selling the flat', date: iso(40), signature: 'Khalid' }).expect(409)
    await ask(stranger, { reason: 'Moving out', date: iso(20), signature: 'Someone Else' }).expect(404)
  })
})

describe('agreeing together', () => {
  test('the landlord agrees and signs; the lease ends on that date', async () => {
    await ask(sara, { reason: 'Moving out', date: iso(20), signature: 'Sara Ahmed' })
    const res = await respond(khalid, { action: 'agree', signature: 'Khalid' })
    expect(res.status).toBe(200)
    expect(res.body.lease.ending.status).toBe('agreed')
    expect(res.body.lease.end.slice(0, 10)).toBe(iso(20))
    expect(res.body.lease.originalEnd.slice(0, 10)).toBe(iso(400))
    expect(res.body.lease.ending.history.map((h) => h.action)).toEqual(['requested', 'agreed'])
  })

  test('the asker cannot answer their own request', async () => {
    await ask(sara, { reason: 'Moving out', date: iso(20), signature: 'Sara Ahmed' })
    const res = await respond(sara, { action: 'agree', signature: 'Sara Ahmed' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('not_your_turn')
  })

  test('they can go back and forth on the date until one agrees', async () => {
    await ask(sara, { reason: 'Moving out', date: iso(20), signature: 'Sara Ahmed' })
    const counter = await respond(khalid, { action: 'counter', date: iso(45), note: 'I need time to find a new tenant', signature: 'Khalid' })
    expect(counter.body.lease.ending).toMatchObject({ status: 'requested', awaiting: 'tenant' })
    await respond(khalid, { action: 'agree', signature: 'Khalid' }).expect(409)
    const done = await respond(sara, { action: 'agree', signature: 'Sara Ahmed' })
    expect(done.body.lease.end.slice(0, 10)).toBe(iso(45))
    expect(done.body.lease.ending.history.map((h) => h.action)).toEqual(['requested', 'countered', 'agreed'])
  })

  test('the asker can withdraw while waiting', async () => {
    await ask(sara, { reason: 'Moving out', date: iso(20), signature: 'Sara Ahmed' })
    await request(app).post(`/api/leases/${leaseId}/ending/withdraw`).set(khalid.auth).expect(409)
    const res = await request(app).post(`/api/leases/${leaseId}/ending/withdraw`).set(sara.auth).expect(200)
    expect(res.body.lease.ending.status).toBe('withdrawn')
    expect((await lease()).status).toBe('active')
  })
})

describe('notice when they cannot agree', () => {
  test('notice is not allowed without asking first', async () => {
    const res = await notice(sara, { reason: 'Moving out', date: iso(40), signature: 'Sara Ahmed' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('talk_first')
  })

  test('after a decline, the asker can give at least 30 days\' notice', async () => {
    await ask(sara, { reason: 'Moving out', date: iso(10), signature: 'Sara Ahmed' })
    const declined = await respond(khalid, { action: 'decline', note: 'Too soon' })
    expect(declined.body.lease.ending.status).toBe('declined')
    expect(declined.body.lease.status).toBe('active')
    const short = await notice(sara, { reason: 'Moving out', date: iso(10), signature: 'Sara Ahmed' })
    expect(short.status).toBe(400)
    expect(short.body.error.details.date).toContain('or later')
    const res = await notice(sara, { reason: 'Moving out', date: iso(31), signature: 'Sara Ahmed' })
    expect(res.status).toBe(200)
    expect(res.body.lease.ending.status).toBe('notice')
    expect(res.body.lease.end.slice(0, 10)).toBe(iso(31))
    expect(outbox.at(-1).subject).toContain('gave notice')
  })

  test('if the other side does not answer for 7 days, notice is allowed', async () => {
    await ask(khalid, { reason: 'Selling the flat', date: iso(20), signature: 'Khalid' })
    await notice(khalid, { reason: 'Selling the flat', date: iso(35), signature: 'Khalid' }).expect(409)
    const clock = require('../src/lib/clock')
    const now = Date.now()
    const spy = jest.spyOn(clock, 'now').mockReturnValue(now + 8 * 86400000)
    const res = await notice(khalid, { reason: 'Selling the flat', date: iso(35), signature: 'Khalid' })
    spy.mockRestore()
    expect(res.status).toBe(200)
    expect(res.body.lease.ending.status).toBe('notice')
  })
})
