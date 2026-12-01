// Short-lived access token (sent in the Authorization header) and a longer refresh token (httpOnly cookie).
const jwt = require('jsonwebtoken')
const { jwt: cfg, env } = require('../config')

const signAccess = (user) => jwt.sign({ sub: String(user._id || user.id) }, cfg.accessSecret, { expiresIn: cfg.accessTtl })
const signRefresh = (user, version = 0) =>
  jwt.sign({ sub: String(user._id || user.id), v: version }, cfg.refreshSecret, { expiresIn: `${cfg.refreshTtlDays}d` })

const verifyAccess = (token) => jwt.verify(token, cfg.accessSecret)
const verifyRefresh = (token) => jwt.verify(token, cfg.refreshSecret)

const refreshCookie = {
  name: 'tenancy_rt',
  options: {
    httpOnly: true,
    secure: env === 'production',
    // Front end (Vercel) and API (Render) are on different sites in production
    sameSite: env === 'production' ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: cfg.refreshTtlDays * 24 * 60 * 60 * 1000,
  },
}

module.exports = { signAccess, signRefresh, verifyAccess, verifyRefresh, refreshCookie }
