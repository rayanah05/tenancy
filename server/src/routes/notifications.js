// /api/notifications — the signed-in person's own notifications (FR-20)
const router = require('express').Router()
const { z } = require('zod')
const Notification = require('../models/Notification')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../middleware/validate')
const { notFound } = require('../lib/errors')
const { remindDue } = require('../lib/rent')

router.use(requireAuth)

const LIMIT = 50
const roleQuery = z.object({ role: z.enum(['landlord', 'tenant']).optional() })
const newestFirst = (a, b) => new Date(b.createdAt) - new Date(a.createdAt)

async function mine(userId, role) {
  const all = await Notification.find(role ? { userId, role } : { userId })
  return all.sort(newestFirst)
}

// GET /api/notifications?role= — newest first, and how many are unread
router.get('/', validate({ query: roleQuery }), async (req, res) => {
    // Make any 'rent due soon' reminders first; a failure here must not stop the list
  await remindDue(req.userId).catch((err) => console.error('Could not make rent reminders:', err.message))
  const list = await mine(req.userId, req.valid.query.role)
  res.json({ notifications: list.slice(0, LIMIT).map((n) => n.toPublic()), unread: list.filter((n) => !n.readAt).length })
})

// POST /api/notifications/read-all — optional { role }
router.post('/read-all', validate({ body: roleQuery }), async (req, res) => {
  const list = (await mine(req.userId, req.body.role)).filter((n) => !n.readAt)
  const now = new Date()
  for (const n of list) { n.readAt = now; await n.save() }
  res.json({ updated: list.length })
})

// POST /api/notifications/:id/read — only the owner; anyone else gets 404
router.post('/:id/read', validate({ params: z.object({ id: z.string().regex(/^[a-f0-9]{24}$/, 'Not found') }) }), async (req, res) => {
  const n = await Notification.findById(req.params.id)
  if (!n || String(n.userId) !== String(req.userId)) throw notFound('Notification')
  if (!n.readAt) { n.readAt = new Date(); await n.save() }
  res.json({ notification: n.toPublic() })
})

module.exports = router
