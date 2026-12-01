// Sends email through SMTP (Brevo in production). Without SMTP settings it prints the email
// to the server log instead, so local development and the demo still work.
const nodemailer = require('nodemailer')
const { env } = require('../config')

const outbox = [] // the last emails sent; tests read this
let transport = null

function getTransport() {
  if (transport || !process.env.SMTP_HOST) return transport
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
  return transport
}

async function send({ to, subject, text }) {
  const mail = { from: process.env.MAIL_FROM || 'Tenancy <no-reply@tenancy.app>', to, subject, text }
  outbox.push(mail)
  if (outbox.length > 50) outbox.shift()
  const t = getTransport()
  if (t) return t.sendMail(mail)
  if (env !== 'test') console.log(`\n[email to ${to}] ${subject}\n${text}\n`)
}

module.exports = { send, outbox }
