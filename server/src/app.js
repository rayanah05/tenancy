// Builds the Express app. Kept separate from server.js so tests can use it without opening a port.
const express = require('express')
const helmet = require('helmet')
const cors = require('cors')
const cookieParser = require('cookie-parser')
const rateLimit = require('express-rate-limit')
const { clientOrigins, env } = require('./config')
const { notFound } = require('./lib/errors')
const errorHandler = require('./middleware/error')

function createApp() {
  const app = express()
  app.set('trust proxy', 1) // Render sits behind a proxy; needed for secure cookies and rate limits
  app.use(helmet())
  app.use(cors({ origin: clientOrigins, credentials: true }))
  app.use(express.json({ limit: '300kb' }))
  app.use(cookieParser())

  // Brute-force protection on login and password reset (NFR-07)
  app.use(['/api/auth/login', '/api/auth/forgot-password', '/api/auth/reset-password'],
    rateLimit({ windowMs: 15 * 60 * 1000, limit: env === 'production' ? 10 : 200, standardHeaders: 'draft-8', legacyHeaders: false,
      message: { error: { code: 'too_many', message: 'Too many attempts. Try again in 15 minutes.' } } }))

  app.use('/health', require('./routes/health'))
  app.use('/api/auth', require('./routes/auth'))
  app.use('/api/me', require('./routes/me'))
  app.use('/api/properties', require('./routes/properties'))
  app.use('/api/leases/:id/ending', require('./routes/ending'))
  app.use('/api/leases/:id/rent', require('./routes/rent'))
  app.use('/api/leases/:id/requests', require('./routes/requests').byLease)
   app.use('/api/requests', require('./routes/requests').requests)
     require('./lib/rent') // listens for 'lease:accepted' and creates the rent months
  require('./lib/home') // extra home-screen data: this month's rent, actions, leases ending soon, on-time record
  app.use('/api/leases/:id/receipts', require('./routes/receipts').byLease)
  app.use('/api/receipts', require('./routes/receipts').receipts)
  app.use('/api/leases', require('./routes/leases').leases)
  app.use('/api/invites', require('./routes/leases').invites)
  app.use('/api/dashboard', require('./routes/dashboard'))
  app.use('/api/verify', require('./routes/verify'))
  app.use('/api/notifications', require('./routes/notifications'))
  // Feature routes are mounted here as they are built (auth, properties, leases, rent, requests…)

  app.use((req, _res, next) => next(notFound('Route')))
  app.use(errorHandler)
  return app
}

module.exports = { createApp }
