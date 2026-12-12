// `npm run demo` — runs the API with in-memory data and sample accounts, so the app can be shown
// without a database. Emails (verification, invites, password reset) are printed in this window.
process.env.NODE_ENV ||= 'development'
process.env.TENANCY_MEMORY_DB = '1'
// Never send real email from the demo, even if server/.env has a Brevo key or SMTP settings:
// empty values here win over .env, so every email is printed instead
process.env.BREVO_API_KEY = ''
process.env.SMTP_HOST = ''
const bcrypt = require('bcryptjs')
const { useMemoryModels } = require('./lib/memoryDb')

const { User, Property, Lease, RentMonth } = useMemoryModels()
const { createApp } = require('./app')
const { port } = require('./config')

async function seed() {
  const passwordHash = await bcrypt.hash('tenancy123', 10)
  const khalid = await User.create({ name: 'Khalid Al-Mannai', email: 'khalid@demo.bh', phone: '+973 3300 0000', passwordHash, emailVerified: true, bankIban: 'BH67BMAG00001299123456', bankName: 'Khalid Al-Mannai' })
  const sara = await User.create({ name: 'Sara Ahmed', email: 'sara@demo.bh', phone: '+973 3333 4444', passwordHash, emailVerified: true })
  await User.create({ name: 'Mona Ali', email: 'mona@demo.bh', phone: '+973 3666 7777', passwordHash, emailVerified: true })

  const flat12 = await Property.create({ landlordId: khalid._id, name: 'Flat 12', address: 'Road 4012, Juffair', type: 'flat', bedrooms: 2 })
  const villa2 = await Property.create({ landlordId: khalid._id, name: 'Villa 2', address: 'Road 31, Saar', type: 'villa', bedrooms: 4 })
  await Property.create({ landlordId: khalid._id, name: 'Flat 4', address: 'Road 4012, Juffair', type: 'flat', bedrooms: 1 })

  // Leases with their contracts, built the same way the API builds them
  const contract = require('./lib/contract')
  const withContract = (lease, property, signedByTenant) => {
    const snap = contract.snapshot({ lease, property, landlord: khalid, kind: 'standard', terms: 'No pets without written permission. The tenant pays electricity and water (EWA).' })
    lease.contract = { snapshot: snap, hash: contract.fingerprint(snap), landlordSignedName: khalid.name, landlordSignedAt: new Date('2025-12-15') }
    if (signedByTenant) Object.assign(lease.contract, { tenantSignedName: sara.name, tenantSignedAt: new Date('2025-12-20') })
    return lease.save()
  }
  const flat12Lease = await withContract(new Lease({ propertyId: flat12._id, landlordId: khalid._id, tenantId: sara._id, tenantEmail: sara.email, tenantPhone: sara.phone,
    start: new Date('2026-01-01'), end: new Date('2026-12-31'), rent: 300, dueDay: 1, status: 'active', respondedAt: new Date('2025-12-20') }), flat12, true)
  await withContract(new Lease({ propertyId: villa2._id, landlordId: khalid._id, tenantEmail: 'mona@demo.bh', tenantPhone: '+973 3666 7777',
    start: new Date('2027-01-01'), end: new Date('2027-12-31'), rent: 450, dueDay: 5, status: 'pending' }), villa2, false)

  // Flat 12's rent months, made the same way signing makes them.
  // January to October are paid, with receipts 0001 to 0010; later months are still open.
  const { createMonths } = require('./lib/rent')
  const { issueReceipt } = require('./lib/receipts')
  await createMonths(flat12Lease)
  const months = (await RentMonth.find({ leaseId: flat12Lease._id })).sort((a, b) => a.month.localeCompare(b.month))
  for (const m of months.filter((x) => x.month <= '2026-10')) {
    m.proof = { paidOn: m.dueDate, reference: '', uploadedAt: m.dueDate }
    m.status = 'paid'
    m.reviewedAt = m.dueDate
    const receipt = await issueReceipt(m, flat12Lease)
    m.receiptId = receipt._id
    await m.save()
  }
}

seed().then(() => {
  createApp().listen(port, () => {
    console.log(`\nTenancy API demo (in-memory data) on http://localhost:${port}`)
    console.log('Sample accounts, password tenancy123:')
    console.log('  khalid@demo.bh  landlord of Flat 12, Villa 2 and Flat 4')
    console.log('  sara@demo.bh    tenant of Flat 12 (rent paid January to October)')
    console.log('  mona@demo.bh    invited to Villa 2\n')
  })
})