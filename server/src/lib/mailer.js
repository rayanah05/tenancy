// Sends email. On Render, free servers cannot use SMTP ports, so when BREVO_API_KEY is set the
// email goes through Brevo's HTTPS API instead. Locally it can use SMTP. With neither set it
// prints the email to the server log, so development and the demo still work.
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

// "Tenancy <me@example.com>" -> { name: 'Tenancy', email: 'me@example.com' }
function parseFrom(from) {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from)
  return m ? { name: m[1] || undefined, email: m[2] } : { email: from.trim() }
}

async function sendWithBrevoApi(mail) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: parseFrom(mail.from), to: [{ email: mail.to }], subject: mail.subject, textContent: mail.text, ...(mail.html && { htmlContent: mail.html }) }),
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) throw new Error(`Brevo API ${res.status}: ${(await res.text()).slice(0, 200)}`)
}

async function send({ to, subject, text, html }) {
  const mail = { from: process.env.MAIL_FROM || 'Tenancy <no-reply@tenancy.app>', to, subject, text, ...(html && { html }) }
  outbox.push(mail)
  if (outbox.length > 50) outbox.shift()
  if (env === 'test') return
  if (process.env.BREVO_API_KEY) return sendWithBrevoApi(mail)
  const t = getTransport()
  if (t) return t.sendMail(mail)
  console.log(`\n[email to ${to}] ${subject}\n${text}\n`)
}

module.exports = { send, outbox, parseFrom }
