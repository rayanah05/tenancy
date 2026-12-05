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

// A profile photo must really be a small PNG or JPEG image, not just any text
const AVATAR = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/
const MAGIC = { png: [0x89, 0x50, 0x4e, 0x47], jpeg: [0xff, 0xd8, 0xff] }
function checkAvatar(value) {
  if (value === '') return ''
  const m = AVATAR.exec(value)
  const bytes = m ? Buffer.from(m[2], 'base64') : null
  if (!bytes || bytes.length > 150 * 1024 || !MAGIC[m[1]].every((b, i) => bytes[i] === b)) {
    throw new ApiError(400, 'bad_avatar', 'Choose a PNG or JPG photo', { avatar: 'Choose a PNG or JPG photo' })
  }
  return value
}

// Bahrain IBAN: BH + 2 check digits + 4-letter bank code + 14 characters (22 in total)
const iban = z.string().transform((v) => v.replace(/\s+/g, '').toUpperCase())
  .refine((v) => v === '' || /^BH\d{2}[A-Z]{4}[A-Z0-9]{14}$/.test(v), 'Enter a Bahrain IBAN, for example BH67 BMAG 0000 1299 1234 56')

// PATCH /api/me — profile and settings
router.patch('/',
  validate({ body: z.object({
    name: S.name.optional(), phone: S.phone.optional(), language: z.enum(['en', 'ar']).optional(),
    reminders: z.boolean().optional(), whatsappReminders: z.boolean().optional(),
    remindDays: z.union([z.literal(1), z.literal(3), z.literal(7)]).optional(),
    startMode: z.enum(['landlord', 'tenant']).optional(),
    bankIban: iban.optional(), bankName: z.string().trim().max(80).optional(),
    avatar: z.string().max(210000).optional(),
  }).strict() }),
  async (req, res) => {
    const user = await currentUser(req)
    if (req.body.avatar !== undefined) req.body.avatar = checkAvatar(req.body.avatar)
    for (const k of ['name', 'phone', 'language', 'reminders', 'whatsappReminders', 'remindDays', 'startMode', 'bankIban', 'bankName', 'avatar']) {
      if (req.body[k] !== undefined) user[k] = req.body[k]
    }
    await user.save()
    res.json({ user: user.toPublic() })
  })

// POST /api/me/logout-others — signs out every other device; this one stays logged in
router.post('/logout-others', async (req, res) => {
  const user = await currentUser(req)
  user.tokenVersion += 1
  await user.save()
  res.cookie(refreshCookie.name, signRefresh(user, user.tokenVersion), refreshCookie.options)
  res.json({ user: user.toPublic(), accessToken: signAccess(user) })
})

// DELETE /api/me — needs the password. Personal details are wiped and every session ends.
// Leases and signed contracts stay, because the other person still needs that record.
router.delete('/',
  validate({ body: z.object({ password: z.string().min(1, 'Enter your password').max(72) }) }),
  async (req, res) => {
    const user = await currentUser(req)
    if (!(await bcrypt.compare(req.body.password, user.passwordHash))) {
      throw new ApiError(400, 'wrong_password', 'Your password is incorrect', { password: 'Your password is incorrect' })
    }
    const crypto = require('crypto')
    user.email = `deleted-${user._id}@deleted.invalid`
    user.phone = ''
    user.avatar = ''
    user.bankIban = ''
    user.bankName = ''
    user.passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 12)
    user.tokenVersion += 1
    user.deletedAt = new Date()
    await user.save()
    res.clearCookie(refreshCookie.name, refreshCookie.options)
    res.json({ ok: true })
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
