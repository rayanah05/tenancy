// FR-01 to FR-06: register, verify, log in, refresh, log out, reset password, profile
process.env.NODE_ENV = 'test'
const { useDb } = require('./helpers/useDb')
const { fakes } = require('./helpers/fakes')

const db = useDb({ fakes: fakes() })

const request = require('supertest')
const { createApp } = require('../src/app')
const { outbox } = require('../src/lib/mailer')

const app = createApp()
const lastToken = () => outbox.at(-1).text.match(/token=([a-f0-9]{64})/)[1]
const cookieOf = (res) => (res.headers['set-cookie'] || []).find((c) => c.startsWith('tenancy_rt='))

const sara = { name: 'Sara Ahmed', email: 'Sara@Example.com', phone: '+973 3333 4444', password: 'rent-on-time-1' }

async function registerAndVerify(u = sara) {
  await request(app).post('/api/auth/register').send(u).expect(201)
  return request(app).post('/api/auth/verify-email').send({ token: lastToken() }).expect(200)
}

beforeEach(async () => { await db.reset(); outbox.length = 0 })

describe('register (FR-01)', () => {
  test('creates the account, stores the email in lower case and sends a verification email', async () => {
    const res = await request(app).post('/api/auth/register').send(sara)
    expect(res.status).toBe(201)
    expect(res.body.user).toMatchObject({ name: 'Sara Ahmed', email: 'sara@example.com', emailVerified: false })
    expect(res.body.needsVerification).toBe(true)
    expect(res.body.user.passwordHash).toBeUndefined()
    expect(outbox.at(-1)).toMatchObject({ to: 'sara@example.com', subject: 'Verify your Tenancy account' })
  })

  test('rejects a weak password and a bad email with field messages', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...sara, email: 'nope', password: 'short' })
    expect(res.status).toBe(400)
    expect(res.body.error.details).toMatchObject({ email: expect.any(String), password: expect.any(String) })
  })

  test('refuses a second account with the same email', async () => {
    await request(app).post('/api/auth/register').send(sara).expect(201)
    const res = await request(app).post('/api/auth/register').send({ ...sara, email: 'sara@example.com' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('email_taken')
  })

  test('sends the email in Arabic when the user chose Arabic', async () => {
    await request(app).post('/api/auth/register').send({ ...sara, language: 'ar' }).expect(201)
    expect(outbox.at(-1).subject).toBe('فعّل حسابك في Tenancy')
  })
})

describe('verify email and log in (FR-02, FR-03)', () => {
  test('login is blocked until the email is verified', async () => {
    await request(app).post('/api/auth/register').send(sara)
    const res = await request(app).post('/api/auth/login').send({ email: sara.email, password: sara.password })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('email_not_verified')
  })

  test('the emailed link verifies the account and starts a session', async () => {
    const res = await registerAndVerify()
    expect(res.body.user.emailVerified).toBe(true)
    expect(res.body.accessToken).toEqual(expect.any(String))
    const cookie = cookieOf(res)
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/Path=\/api\/auth/)
  })

  test('a link can only be used once', async () => {
    await request(app).post('/api/auth/register').send(sara)
    const token = lastToken()
    await request(app).post('/api/auth/verify-email').send({ token }).expect(200)
    await request(app).post('/api/auth/verify-email').send({ token }).expect(400)
  })

  test('wrong password and unknown email give the same answer', async () => {
    await registerAndVerify()
    const a = await request(app).post('/api/auth/login').send({ email: sara.email, password: 'wrong-password' })
    const b = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' })
    expect(a.status).toBe(401)
    expect(b.status).toBe(401)
    expect(a.body.error.message).toBe(b.body.error.message)
  })

  test('correct details log in', async () => {
    await registerAndVerify()
    const res = await request(app).post('/api/auth/login').send({ email: 'SARA@example.com', password: sara.password })
    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe('sara@example.com')
    expect(cookieOf(res)).toBeDefined()
  })
})

describe('sessions (FR-03)', () => {
  test('refresh gives a new access token, and logout ends the session', async () => {
    const login = await registerAndVerify()
    const cookie = cookieOf(login).split(';')[0]
    const refreshed = await request(app).post('/api/auth/refresh').set('Cookie', cookie)
    expect(refreshed.status).toBe(200)
    expect(refreshed.body.accessToken).toEqual(expect.any(String))

    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204)
    await request(app).post('/api/auth/refresh').set('Cookie', cookie).expect(401)
  })

  test('refresh without a cookie is refused', async () => {
    await request(app).post('/api/auth/refresh').expect(401)
  })
})

describe('forgot and reset password (FR-04)', () => {
  test('the answer is the same whether or not the email exists', async () => {
    await registerAndVerify()
    outbox.length = 0
    const a = await request(app).post('/api/auth/forgot-password').send({ email: sara.email })
    const b = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' })
    expect(a.body).toEqual(b.body)
    expect(outbox).toHaveLength(1)
  })

  test('the reset link sets a new password and logs out old sessions', async () => {
    const login = await registerAndVerify()
    const oldCookie = cookieOf(login).split(';')[0]
    await request(app).post('/api/auth/forgot-password').send({ email: sara.email })
    await request(app).post('/api/auth/reset-password').send({ token: lastToken(), password: 'new-password-22' }).expect(200)

    await request(app).post('/api/auth/refresh').set('Cookie', oldCookie).expect(401)
    await request(app).post('/api/auth/login').send({ email: sara.email, password: sara.password }).expect(401)
    await request(app).post('/api/auth/login').send({ email: sara.email, password: 'new-password-22' }).expect(200)
  })
})

describe('profile (FR-05, FR-06)', () => {
  test('needs a login', async () => {
    await request(app).get('/api/me').expect(401)
  })

  test('shows and updates name, phone, language and reminders', async () => {
    const { body } = await registerAndVerify()
    const auth = { Authorization: `Bearer ${body.accessToken}` }
    const me = await request(app).get('/api/me').set(auth)
    expect(me.body.user.name).toBe('Sara Ahmed')

    const res = await request(app).patch('/api/me').set(auth).send({ name: 'Sara A.', language: 'ar', reminders: false })
    expect(res.status).toBe(200)
    expect(res.body.user).toMatchObject({ name: 'Sara A.', language: 'ar', reminders: false })
  })

  test('cannot change fields that are not allowed', async () => {
    const { body } = await registerAndVerify()
    const res = await request(app).patch('/api/me').set('Authorization', `Bearer ${body.accessToken}`).send({ emailVerified: false })
    expect(res.status).toBe(400)
  })

  test('changing the password needs the current one', async () => {
    const { body } = await registerAndVerify()
    const auth = { Authorization: `Bearer ${body.accessToken}` }
    const wrong = await request(app).patch('/api/me/password').set(auth).send({ current: 'nope', password: 'another-pass-9' })
    expect(wrong.status).toBe(400)
    expect(wrong.body.error.details.current).toBeDefined()
    const ok = await request(app).patch('/api/me/password').set(auth).send({ current: sara.password, password: 'another-pass-9' })
    expect(ok.status).toBe(200)
    expect(ok.body.user.passwordChangedAt).toEqual(expect.any(String))
    await request(app).post('/api/auth/login').send({ email: sara.email, password: 'another-pass-9' }).expect(200)
  })
})
