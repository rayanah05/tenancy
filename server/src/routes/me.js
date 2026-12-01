// /api/me — the logged-in user's profile, language and password (FR-05, FR-06)
const router = require('express').Router()
const bcrypt = require('bcryptjs')
const { z } = require('zod')
const User = require('../models/User')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../middleware/validate')
const S = require('../lib/schemas')
const { signAccess, signRefresh, refreshCookie } = require('../lib/tokens')
const { ApiError, unauthorized } = require('../lib/errors')

router.use(requireAuth)

async function currentUser(req) {
  const user = await User.findById(req.userId)
  if (!user) throw unauthorized()
  return user
}

// GET /api/me
router.get('/', async (req, res) => {
  res.json({ user: (await currentUser(req)).toPublic() })
})

// PATCH /api/me — name, phone, language, email reminders
router.patch('/',
  validate({ body: z.object({ name: S.name.optional(), phone: S.phone.optional(), language: z.enum(['en', 'ar']).optional(), reminders: z.boolean().optional() }).strict() }),
  async (req, res) => {
    const user = await currentUser(req)
    for (const k of ['name', 'phone', 'language', 'reminders']) if (req.body[k] !== undefined) user[k] = req.body[k]
    await user.save()
    res.json({ user: user.toPublic() })
  })

// PATCH /api/me/password — needs the current password; ends other sessions but keeps this one
router.patch('/password',
  validate({ body: z.object({ current: z.string().min(1, 'Enter your current password').max(72), password: S.password }) }),
  async (req, res) => {
    const user = await currentUser(req)
    if (!(await bcrypt.compare(req.body.current, user.passwordHash))) {
      throw new ApiError(400, 'wrong_password', 'Your current password is incorrect', { current: 'Your current password is incorrect' })
    }
    user.passwordHash = await bcrypt.hash(req.body.password, 12)
    user.passwordChangedAt = new Date()
    user.tokenVersion += 1
    await user.save()
    res.cookie(refreshCookie.name, signRefresh(user, user.tokenVersion), refreshCookie.options)
    res.json({ user: user.toPublic(), accessToken: signAccess(user) })
  })

module.exports = router
