// Registers and verifies a user, then returns an auth header for them
const request = require('supertest')
const { outbox } = require('../../src/lib/mailer')

const lastLink = (kind) => outbox.at(-1).text.match(new RegExp(`${kind}\\?token=([a-f0-9]{64})`))[1]

async function signUp(app, { name, email, password = 'a-good-password-1' }) {
  await request(app).post('/api/auth/register').send({ name, email, password }).expect(201)
  const res = await request(app).post('/api/auth/verify-email').send({ token: lastLink('verify-email') }).expect(200)
  return { user: res.body.user, auth: { Authorization: `Bearer ${res.body.accessToken}` } }
}

module.exports = { signUp, lastLink }
