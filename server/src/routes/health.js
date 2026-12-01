// GET /health — used by Render and UptimeRobot to check the API and the database are up.
const router = require('express').Router()
const mongoose = require('mongoose')

router.get('/', (_req, res) => {
  if (process.env.TENANCY_MEMORY_DB) return res.json({ status: 'ok', db: 'memory', time: new Date().toISOString() })
  const db = mongoose.connection.readyState === 1 ? 'up' : 'down'
  res.status(db === 'up' ? 200 : 503).json({ status: db === 'up' ? 'ok' : 'degraded', db, time: new Date().toISOString() })
})

module.exports = router
