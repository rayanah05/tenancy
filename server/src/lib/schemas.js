// Shared field rules, so the same limits apply everywhere
const { z } = require('zod')

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(120)
const password = z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters')
const name = z.string().trim().min(1, 'Enter your name').max(80)
const phone = z.string().trim().regex(/^[+0-9 ]{0,20}$/, 'Enter a valid phone number').optional().default('')
const token = z.string().regex(/^[a-f0-9]{64}$/, 'This link is not valid')

module.exports = { email, password, name, phone, token }
