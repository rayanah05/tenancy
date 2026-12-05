// Settings: preferences, bank details, profile photo, other devices, delete account
process.env.NODE_ENV = 'test'
const { useDb } = require('./helpers/useDb')
const { fakes } = require('./helpers/fakes')

const db = useDb({ fakes: fakes() })

const request = require('supertest')
const { createApp } = require('../src/app')
const { outbox } = require('../src/lib/mailer')

const app = createApp()
const PASSWORD = 'a-good-password-1'
beforeEach(() => db.reset())

// Registers, verifies and logs in; returns the auth header and the refresh cookie
async function register(email) {
  await request(app).post('/api/auth/register').send({ name: 'Test Person', email, password: PASSWORD }).expect(201)
  const token = outbox.at(-1).text.match(/verify-email\?token=([a-f0-9]{64})/)[1]
  await request(app).post('/api/auth/verify-email').send({ token }).expect(200)
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD }).expect(200)
  return { auth: { Authorization: `Bearer ${res.body.accessToken}` }, cookie: res.headers['set-cookie'], password: PASSWORD }
}

// a real 1x1 PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

describe('settings', () => {
  test('saves reminders, start page and bank details; rejects a wrong IBAN', async () => {
    const me = await register('settings@demo.bh')
    const ok = await request(app).patch('/api/me').set(me.auth)
      .send({ whatsappReminders: true, remindDays: 7, startMode: 'tenant', bankIban: 'bh67 bmag 0000 1299 1234 56', bankName: 'Khalid Al-Mannai' })
    expect(ok.status).toBe(200)
    expect(ok.body.user).toMatchObject({ whatsappReminders: true, remindDays: 7, startMode: 'tenant', bankIban: 'BH67BMAG00001299123456' })
    const bad = await request(app).patch('/api/me').set(me.auth).send({ bankIban: 'GB33 1234' })
    expect(bad.status).toBe(400)
    expect((await request(app).patch('/api/me').set(me.auth).send({ remindDays: 5 })).status).toBe(400)
  })

  test('profile photo must be a real image, and can be removed', async () => {
    const me = await register('photo@demo.bh')
    expect((await request(app).patch('/api/me').set(me.auth).send({ avatar: 'data:image/png;base64,aGVsbG8=' })).status).toBe(400)
    const set = await request(app).patch('/api/me').set(me.auth).send({ avatar: PNG })
    expect(set.body.user.avatar).toBe(PNG)
    const removed = await request(app).patch('/api/me').set(me.auth).send({ avatar: '' })
    expect(removed.body.user.avatar).toBe('')
  })

  test('log out other devices keeps this one and ends the old one', async () => {
    const me = await register('devices@demo.bh')
    const res = await request(app).post('/api/me/logout-others').set(me.auth)
    expect(res.status).toBe(200)
    expect(res.body.accessToken).toBeTruthy()
    const oldRefresh = await request(app).post('/api/auth/refresh').set('Cookie', me.cookie)
    expect(oldRefresh.status).toBe(401)
  })

  test('deleting the account needs the password and wipes personal details', async () => {
    const me = await register('leaving@demo.bh')
    expect((await request(app).delete('/api/me').set(me.auth).send({ password: 'wrong-password' })).status).toBe(400)
    expect((await request(app).delete('/api/me').set(me.auth).send({ password: me.password })).status).toBe(200)
    const login = await request(app).post('/api/auth/login').send({ email: 'leaving@demo.bh', password: me.password })
    expect(login.status).toBe(401)
  })
})
