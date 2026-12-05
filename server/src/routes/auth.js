// /api/auth — register, verify email, log in, refresh, log out, forgot and reset password (FR-01 to FR-04)
const router = require('express').Router()
const bcrypt = require('bcryptjs')
const { z } = require('zod')
const User = require('../models/User')
const validate = require('../middleware/validate')
const S = require('../lib/schemas')
const oneTime = require('../lib/oneTimeToken')
const mailer = require('../lib/mailer')
const emails = require('../lib/emails')
const { signAccess, signRefresh, verifyRefresh, refreshCookie } = require('../lib/tokens')
const { ApiError, unauthorized, badRequest } = require('../lib/errors')

const BCRYPT_ROUNDS = 12
const requireVerified = () => process.env.REQUIRE_EMAIL_VERIFICATION !== 'false'

function startSession(res, user) {
  res.cookie(refreshCookie.name, signRefresh(user, user.tokenVersion), refreshCookie.options)
  return { user: user.toPublic(), accessToken: signAccess(user) }
}

async function sendVerification(user) {
  const t = oneTime.create(24 * 60)
  user.verifyTokenHash = t.hash
  user.verifyTokenExpires = t.expires
  await user.save()
  await mailer.send({ to: user.email, ...emails.verify(user, t.token) })
}

// POST /api/auth/register
router.post('/register',
  validate({ body: z.object({ name: S.name, email: S.email, phone: S.phone, password: S.password, language: z.enum(['en', 'ar']).optional() }) }),
  async (req, res) => {
    const { name, email, phone, password, language } = req.body
    if (await User.exists({ email })) {
      throw new ApiError(409, 'email_taken', 'An account with this email already exists', { email: 'An account with this email already exists' })
    }
    const user = new User({ name, email, phone, language, passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) })
    await sendVerification(user)
    if (!requireVerified()) return res.status(201).json(startSession(res, user))
    res.status(201).json({ user: user.toPublic(), needsVerification: true })
  })

// POST /api/auth/verify-email
router.post('/verify-email', validate({ body: z.object({ token: S.token }) }), async (req, res) => {
  const user = await User.findOne({ verifyTokenHash: oneTime.hash(req.body.token), verifyTokenExpires: { $gt: new Date() } })
  if (!user) throw badRequest('This link is not valid or has expired. Ask for a new one.')
  user.emailVerified = true
  user.verifyTokenHash = undefined
  user.verifyTokenExpires = undefined
  await user.save()
  res.json(startSession(res, user))
})

// POST /api/auth/resend-verification — same answer whether or not the email exists
router.post('/resend-verification', validate({ body: z.object({ email: S.email }) }), async (req, res) => {
  const user = await User.findOne({ email: req.body.email })
  if (user && !user.emailVerified) await sendVerification(user)
  res.json({ message: 'If this account needs verifying, we sent a new link.' })
})

// POST /api/auth/login
router.post('/login', validate({ body: z.object({ email: S.email, password: z.string().min(1, 'Enter your password').max(72) }) }),
  async (req, res) => {
    const user = await User.findOne({ email: req.body.email })
    // Same message for unknown email and wrong password, so emails can't be guessed
    if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
      throw unauthorized('Email or password is incorrect')
    }
    if (requireVerified() && !user.emailVerified) {
      throw new ApiError(403, 'email_not_verified', 'Verify your email first. Check your inbox for the link.')
    }
    user.lastLoginAt = new Date()
    user.lastLoginAgent = describeAgent(req.get('user-agent'))
    await user.save()
    res.json(startSession(res, user))
  })

// "Chrome on Windows" from a browser's user-agent text (shown in Settings → Last login)
function describeAgent(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a browser'
  const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${browser} on ${os}` : browser
}

// POST /api/auth/refresh — uses the httpOnly cookie, returns a new access token and rotates the cookie
router.post('/refresh', async (req, res) => {
  const raw = req.cookies?.[refreshCookie.name]
  if (!raw) throw unauthorized()
  let payload
  try { payload = verifyRefresh(raw) } catch { throw unauthorized('Your session has expired. Please log in again.') }
  const user = await User.findById(payload.sub)
  if (!user || user.tokenVersion !== payload.v) throw unauthorized('Your session has expired. Please log in again.')
  res.json(startSession(res, user))
})

// POST /api/auth/logout — ends this session and every other one
router.post('/logout', async (req, res) => {
  const raw = req.cookies?.[refreshCookie.name]
  if (raw) {
    try {
      const { sub } = verifyRefresh(raw)
      await User.updateOne({ _id: sub }, { $inc: { tokenVersion: 1 } })
    } catch { /* already invalid: nothing to end */ }
  }
  const { maxAge, ...opts } = refreshCookie.options // eslint-disable-line no-unused-vars
  res.clearCookie(refreshCookie.name, opts)
  res.status(204).end()
})

// POST /api/auth/forgot-password — always the same answer, so emails can't be guessed
router.post('/forgot-password', validate({ body: z.object({ email: S.email }) }), async (req, res) => {
  const user = await User.findOne({ email: req.body.email })
  if (user) {
    const t = oneTime.create(30)
    user.resetTokenHash = t.hash
    user.resetTokenExpires = t.expires
    await user.save()
    await mailer.send({ to: user.email, ...emails.reset(user, t.token) })
  }
  res.json({ message: 'If an account uses this email, we sent a reset link.' })
})

// POST /api/auth/reset-password
router.post('/reset-password', validate({ body: z.object({ token: S.token, password: S.password }) }), async (req, res) => {
  const user = await User.findOne({ resetTokenHash: oneTime.hash(req.body.token), resetTokenExpires: { $gt: new Date() } })
  if (!user) throw badRequest('This link is not valid or has expired. Ask for a new one.')
  user.passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS)
  user.passwordChangedAt = new Date()
  user.resetTokenHash = undefined
  user.resetTokenExpires = undefined
  user.emailVerified = true // they proved they own the inbox
  user.tokenVersion += 1 // log out everywhere
  await user.save()
  res.json({ message: 'Password changed. You can log in now.' })
})

module.exports = router
