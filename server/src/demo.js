// `npm run demo` — runs the API with in-memory data and sample accounts, so the app can be shown
// without a database. Emails (verification, invites, password reset) are printed in this window.
process.env.NODE_ENV ||= 'development'
process.env.TENANCY_MEMORY_DB = '1'
const bcrypt = require('bcryptjs')
const { useMemoryModels } = require('./lib/memoryDb')

const { User, Property, Lease } = useMemoryModels()
const { createApp } = require('./app')
const { port } = require('./config')

async function seed() {
  const passwordHash = await bcrypt.hash('tenancy123', 10)
  const khalid = await User.create({ name: 'Khalid Al-Mannai', email: 'khalid@demo.bh', phone: '+973 3300 0000', passwordHash, emailVerified: true })
  const sara = await User.create({ name: 'Sara Ahmed', email: 'sara@demo.bh', phone: '+973 3333 4444', passwordHash, emailVerified: true })
  await User.create({ name: 'Mona Ali', email: 'mona@demo.bh', passwordHash, emailVerified: true })

  const flat12 = await Property.create({ landlordId: khalid._id, name: 'Flat 12', address: 'Road 4012, Juffair', type: 'flat', bedrooms: 2 })
  const villa2 = await Property.create({ landlordId: khalid._id, name: 'Villa 2', address: 'Road 31, Saar', type: 'villa', bedrooms: 4 })
  await Property.create({ landlordId: khalid._id, name: 'Flat 4', address: 'Road 4012, Juffair', type: 'flat', bedrooms: 1 })

  await Lease.create({ propertyId: flat12._id, landlordId: khalid._id, tenantId: sara._id, tenantEmail: sara.email,
    start: new Date('2026-01-01'), end: new Date('2026-12-31'), rent: 300, dueDay: 1, status: 'active', respondedAt: new Date('2025-12-20') })
  await Lease.create({ propertyId: villa2._id, landlordId: khalid._id, tenantEmail: 'mona@demo.bh',
    start: new Date('2027-01-01'), end: new Date('2027-12-31'), rent: 450, dueDay: 5, status: 'pending' })
}

seed().then(() => {
  createApp().listen(port, () => {
    console.log(`\nTenancy API demo (in-memory data) on http://localhost:${port}`)
    console.log('Sample accounts, password tenancy123:')
    console.log('  khalid@demo.bh  landlord of Flat 12, Villa 2 and Flat 4')
    console.log('  sara@demo.bh    tenant of Flat 12')
    console.log('  mona@demo.bh    invited to Villa 2\n')
  })
})
