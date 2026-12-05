// The lease contract. When the landlord sends an invite, the contract terms are frozen into a
// snapshot and fingerprinted with SHA-256. The tenant signs that exact snapshot, so later edits to
// the property cannot change what was signed. The screen shows the terms in English or Arabic.
const crypto = require('crypto')

// Ending early: talk first and agree a date; if that fails, either side may end it with 30 days' notice
const CANCELLATION_RULE = { noticeDays: 30, mutualEarlyEnd: true, answerDays: 7 }

const iso = (d) => new Date(d).toISOString().slice(0, 10)

// Stable JSON (sorted keys) so the same contract always gives the same fingerprint
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function snapshot({ lease, property, landlord, kind, terms, file }) {
  return {
    version: 1,
    kind, // 'standard' (built from the lease) or 'upload' (the landlord's own PDF)
    property: { name: property.name, address: property.address, type: property.type, bedrooms: property.bedrooms },
    landlord: { name: landlord.name, email: landlord.email },
    tenantEmail: lease.tenantEmail,
    start: iso(lease.start),
    end: iso(lease.end),
    rent: lease.rent,
    dueDay: lease.dueDay,
    extraTerms: kind === 'standard' ? (terms || '') : '',
    file: file ? { name: file.name, sha256: file.sha256, size: file.size } : null,
    cancellation: CANCELLATION_RULE,
  }
}

const fingerprint = (snap) => crypto.createHash('sha256').update(canonical(snap)).digest('hex')

// Signatures are the signer's full name, typed exactly as on their account
const normalise = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase()
const nameMatches = (typed, accountName) => normalise(typed) === normalise(accountName)

module.exports = { snapshot, fingerprint, nameMatches, CANCELLATION_RULE }
