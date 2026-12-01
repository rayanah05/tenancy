// Reads settings from environment variables. Real values live only in Render / a local .env file.
require('dotenv').config({ quiet: true })

const required = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']
const env = process.env.NODE_ENV || 'development'

if (env === 'production') {
  const missing = required.filter((k) => !process.env[k])
  if (missing.length) throw new Error('Missing environment variables: ' + missing.join(', '))
}

module.exports = {
  env,
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tenancy',
  // Front-end origins allowed to call the API (comma separated)
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
    accessTtl: '15m',
    refreshTtlDays: 7,
  },
}
