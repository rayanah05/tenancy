// Tests for the API setup and shared middleware. These need no database.
process.env.NODE_ENV = 'test'
const express = require('express')
const request = require('supertest')
const { z } = require('zod')
const { createApp } = require('../src/app')
const requireAuth = require('../src/middleware/requireAuth')
const validate = require('../src/middleware/validate')
const errorHandler = require('../src/middleware/error')
const { signAccess } = require('../src/lib/tokens')

// A tiny app that uses the shared middleware the same way feature routes will
function testApp() {
  const app = express()
  app.use(express.json())
  app.get('/private', requireAuth, (req, res) => res.json({ userId: req.userId }))
  app.post('/lease', validate({ body: z.object({ rent: z.number().positive(), dueDay: z.number().int().min(1).max(28) }) }),
    (req, res) => res.json(req.body))
  app.use(errorHandler)
  return app
}

describe('API setup', () => {
  const app = createApp()

  test('GET /health reports the database as down when it is not connected', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(503)
    expect(res.body).toMatchObject({ status: 'degraded', db: 'down' })
  })

  test('unknown routes return a 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/nothing-here')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('not_found')
  })

  test('secure headers are set (helmet)', async () => {
    const res = await request(app).get('/health')
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-powered-by']).toBeUndefined()
  })

  test('only the configured front end may call the API (CORS)', async () => {
    const ok = await request(app).get('/health').set('Origin', 'http://localhost:5173')
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    const other = await request(app).get('/health').set('Origin', 'https://evil.example')
    expect(other.headers['access-control-allow-origin']).toBeUndefined()
  })

  test('broken JSON gets a clear 400, not a crash', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('bad_json')
  })
})

describe('requireAuth', () => {
  const app = testApp()

  test('rejects a request with no token', async () => {
    const res = await request(app).get('/private')
    expect(res.status).toBe(401)
  })

  test('rejects a forged token', async () => {
    const res = await request(app).get('/private').set('Authorization', 'Bearer not-a-real-token')
    expect(res.status).toBe(401)
  })

  test('accepts a valid token and passes the user id on', async () => {
    const token = signAccess({ _id: '64b7f0c2a1b2c3d4e5f60718' })
    const res = await request(app).get('/private').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.userId).toBe('64b7f0c2a1b2c3d4e5f60718')
  })
})

describe('validate', () => {
  const app = testApp()

  test('lists every invalid field', async () => {
    const res = await request(app).post('/lease').send({ rent: -5, dueDay: 31 })
    expect(res.status).toBe(400)
    expect(Object.keys(res.body.error.details).sort()).toEqual(['dueDay', 'rent'])
  })

  test('passes clean data through', async () => {
    const res = await request(app).post('/lease').send({ rent: 300, dueDay: 1, extra: 'dropped' })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ rent: 300, dueDay: 1 })
  })
})
