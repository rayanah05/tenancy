// FR-07 to FR-11: properties, leases, contracts, invites and the home-screen numbers
process.env.NODE_ENV = 'test'
const { useDb } = require('./helpers/useDb')
const { fakes } = require('./helpers/fakes')

const db = useDb({ fakes: fakes() })

const request = require('supertest')
const { createApp } = require('../src/app')
const { outbox } = require('../src/lib/mailer')
const { bus } = require('../src/lib/events')
const { signUp, lastLink } = require('./helpers/session')

const app = createApp()
const flat = { name: 'Flat 12', address: 'Building 45, Road 12, Juffair', type: 'flat', bedrooms: 2 }
const lease = { tenantEmail: 'sara@example.com', start: '2026-01-01', end: '2026-12-31', rent: 300, dueDay: 1, signature: 'Khalid', agree: true }
const PDF = Buffer.from('%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n')

let khalid, sara, stranger
beforeEach(async () => {
  await db.reset()
  outbox.length = 0
  khalid = await signUp(app, { name: 'Khalid', email: 'khalid@example.com' })
  sara = await signUp(app, { name: 'Sara Ahmed', email: 'sara@example.com' })
  stranger = await signUp(app, { name: 'Someone Else', email: 'else@example.com' })
})

async function addFlat(body = flat) {
  const res = await request(app).post('/api/properties').set(khalid.auth).send(body).expect(201)
  return res.body.property
}
function invite(propertyId, body = lease) {
  return request(app).post(`/api/properties/${propertyId}/leases`).set(khalid.auth).send(body)
}
// The tenant opens the invite, then signs the contract they were shown
async function sign(key, who = sara, signature = 'Sara Ahmed') {
  const view = await request(app).get(`/api/invites/${key}`).set(who.auth)
  return request(app).post(`/api/invites/${key}/sign`).set(who.auth).send({ signature, agree: true, hash: view.body.lease?.contract?.hash || '0'.repeat(64) })
}

describe('properties (FR-07)', () => {
  test('a landlord adds a property and sees it in the list', async () => {
    const p = await addFlat()
    expect(p).toMatchObject({ name: 'Flat 12', type: 'flat', bedrooms: 2, lease: null })
    const list = await request(app).get('/api/properties').set(khalid.auth).expect(200)
    expect(list.body.properties.map((x) => x.name)).toEqual(['Flat 12'])
  })

  test('missing name and address are reported per field', async () => {
    const res = await request(app).post('/api/properties').set(khalid.auth).send({ type: 'castle' })
    expect(res.status).toBe(400)
    expect(Object.keys(res.body.error.details).sort()).toEqual(['address', 'name', 'type'])
  })

  test('the same property cannot be added twice, even with different spacing or capitals', async () => {
    await addFlat()
    const res = await request(app).post('/api/properties').set(khalid.auth).send({ ...flat, name: ' flat  12 ', address: 'building 45, road 12, JUFFAIR' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('duplicate_property')
    // a different flat in the same building is fine
    await addFlat({ ...flat, name: 'Flat 14' })
  })

  test('renaming a property into a duplicate is refused too', async () => {
    await addFlat()
    const other = await addFlat({ ...flat, name: 'Flat 14' })
    await request(app).patch(`/api/properties/${other.id}`).set(khalid.auth).send({ name: 'Flat 12' }).expect(409)
  })

  test('other users cannot see, edit or delete it (they get 404)', async () => {
    const p = await addFlat()
    await request(app).get(`/api/properties/${p.id}`).set(stranger.auth).expect(404)
    await request(app).patch(`/api/properties/${p.id}`).set(stranger.auth).send({ name: 'Mine now' }).expect(404)
    await request(app).delete(`/api/properties/${p.id}`).set(stranger.auth).expect(404)
    const list = await request(app).get('/api/properties').set(stranger.auth)
    expect(list.body.properties).toEqual([])
  })

  test('the owner can rename it, and delete it while it has no lease', async () => {
    const p = await addFlat()
    const res = await request(app).patch(`/api/properties/${p.id}`).set(khalid.auth).send({ name: 'Flat 12A' }).expect(200)
    expect(res.body.property.name).toBe('Flat 12A')
    await request(app).delete(`/api/properties/${p.id}`).set(khalid.auth).expect(204)
  })

  test('needs a login', async () => {
    await request(app).get('/api/properties').expect(401)
  })
})

describe('leases, contracts and invites (FR-08, FR-09)', () => {
  test('the landlord signs the contract and the tenant is emailed an invite', async () => {
    const p = await addFlat()
    const res = await invite(p.id)
    expect(res.status).toBe(201)
    expect(res.body.lease).toMatchObject({ status: 'pending', tenantEmail: 'sara@example.com', rent: 300, dueDay: 1 })
    expect(res.body.lease.contract).toMatchObject({ kind: 'standard', landlordSignedName: 'Khalid', tenantSignedName: null })
    expect(res.body.lease.contract.hash).toMatch(/^[a-f0-9]{64}$/)
    expect(res.body.inviteUrl).toContain('/tenant/invite?token=')
    expect(outbox.at(-1)).toMatchObject({ to: 'sara@example.com', subject: 'Khalid invited you to a lease on Tenancy' })
    const again = await request(app).get(`/api/properties/${p.id}`).set(khalid.auth)
    expect(again.body.property.lease.status).toBe('pending')
  })

  test('the landlord must sign with their own full name and tick the box', async () => {
    const p = await addFlat()
    const wrong = await invite(p.id, { ...lease, signature: 'Someone' })
    expect(wrong.status).toBe(400)
    expect(wrong.body.error.details.signature).toContain('Khalid')
    const unticked = await invite(p.id, { ...lease, agree: false })
    expect(unticked.status).toBe(400)
    expect(unticked.body.error.details.agree).toBeDefined()
  })

  test('checks dates, rent and due day', async () => {
    const p = await addFlat()
    const res = await invite(p.id, { ...lease, tenantEmail: 'x', start: '2026-05-01', end: '2026-04-01', rent: 0, dueDay: 31 })
    expect(res.status).toBe(400)
    expect(Object.keys(res.body.error.details).sort()).toEqual(['dueDay', 'end', 'rent', 'tenantEmail'])
  })

  test('a landlord cannot invite themselves', async () => {
    const p = await addFlat()
    await invite(p.id, { ...lease, tenantEmail: 'khalid@example.com' }).expect(400)
  })

  test('only one invite per property at a time: no duplicates for the tenant', async () => {
    const p = await addFlat()
    const first = await invite(p.id).expect(201)
    const second = await invite(p.id)
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('invite_open')
    // after withdrawing the first one, a new invite can go out
    await request(app).post(`/api/leases/${first.body.lease.id}/withdraw`).set(khalid.auth).expect(200)
    await invite(p.id).expect(201)
    const mine = await request(app).get('/api/leases/mine').set(sara.auth)
    expect(mine.body.leases).toHaveLength(1)
  })

  test('a withdrawn invite can no longer be opened or signed', async () => {
    const p = await addFlat()
    const created = await invite(p.id)
    const token = lastLink('tenant/invite')
    await request(app).post(`/api/leases/${created.body.lease.id}/withdraw`).set(khalid.auth).expect(200)
    await request(app).get(`/api/invites/${token}`).set(sara.auth).expect(404)
  })

  test('a new lease cannot overlap an active one', async () => {
    const p = await addFlat()
    await invite(p.id)
    await sign(lastLink('tenant/invite')).then((r) => expect(r.status).toBe(200))
    const res = await invite(p.id, { ...lease, tenantEmail: 'ali@example.com', start: '2026-06-01', end: '2027-05-31' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('lease_overlap')
    await invite(p.id, { ...lease, tenantEmail: 'ali@example.com', start: '2027-01-01', end: '2027-12-31' }).expect(201)
  })

  test('a property with a lease cannot be deleted', async () => {
    const p = await addFlat()
    await invite(p.id).expect(201)
    await request(app).delete(`/api/properties/${p.id}`).set(khalid.auth).expect(409)
  })
})

describe('uploaded contract PDF', () => {
  const form = (pid, file, name = 'contract.pdf') => {
    let r = request(app).post(`/api/properties/${pid}/leases`).set(khalid.auth)
    for (const [k, v] of Object.entries({ ...lease, contractKind: 'upload' })) r = r.field(k, String(v))
    return file ? r.attach('contractFile', file, name) : r
  }

  test('the landlord can attach their own PDF contract', async () => {
    const p = await addFlat()
    const res = await form(p.id, PDF)
    expect(res.status).toBe(201)
    expect(res.body.lease.contract.kind).toBe('upload')
  })

  test('only real PDF files are accepted, and one is required', async () => {
    const p = await addFlat()
    const fake = await form(p.id, Buffer.from('not a pdf at all'), 'contract.pdf')
    expect(fake.status).toBe(400)
    expect(fake.body.error.details.contractFile).toBeDefined()
    const none = await form(p.id, null)
    expect(none.status).toBe(400)
    expect(none.body.error.details.contractFile).toBeDefined()
  })

  test('the invited tenant and the two parties can read it; strangers cannot', async () => {
    const p = await addFlat()
    const created = await form(p.id, PDF)
    const token = lastLink('tenant/invite')
    const tenantView = await request(app).get(`/api/invites/${token}/file`).set(sara.auth)
    expect(tenantView.status).toBe(200)
    expect(tenantView.headers['content-type']).toBe('application/pdf')
    await request(app).get(`/api/invites/${token}/file`).set(stranger.auth).expect(403)
    await request(app).get(`/api/leases/${created.body.lease.id}/contract/file`).set(khalid.auth).expect(200)
    await request(app).get(`/api/leases/${created.body.lease.id}/contract/file`).set(stranger.auth).expect(404)
  })
})

describe('the tenant signs the contract (FR-10)', () => {
  test('the tenant reads the contract and signs it; the lease becomes active', async () => {
    const accepted = jest.fn()
    bus.on('lease:accepted', accepted)
    const p = await addFlat()
    await invite(p.id, { ...lease, terms: 'No pets.' })
    const token = lastLink('tenant/invite')

    const view = await request(app).get(`/api/invites/${token}`).set(sara.auth).expect(200)
    expect(view.body.lease).toMatchObject({ landlordName: 'Khalid', rent: 300, property: { name: 'Flat 12' } })
    expect(view.body.lease.terms).toMatchObject({ extraTerms: 'No pets.', cancellation: { noticeDays: 30 }, landlord: { name: 'Khalid' } })

    const res = await sign(token)
    expect(res.status).toBe(200)
    expect(res.body.lease).toMatchObject({ status: 'active', tenantName: 'Sara Ahmed', contract: { tenantSignedName: 'Sara Ahmed' } })
    expect(accepted).toHaveBeenCalledTimes(1)
    bus.off('lease:accepted', accepted)

    const forLandlord = await request(app).get(`/api/properties/${p.id}`).set(khalid.auth)
    expect(forLandlord.body.property.lease).toMatchObject({ status: 'active', tenantName: 'Sara Ahmed' })
  })

  test('the tenant must type their own full name', async () => {
    const p = await addFlat()
    await invite(p.id)
    const res = await sign(lastLink('tenant/invite'), sara, 'S. Ahmed')
    expect(res.status).toBe(400)
    expect(res.body.error.details.signature).toContain('Sara Ahmed')
  })

  test('signing an old version of the contract is refused', async () => {
    const p = await addFlat()
    await invite(p.id)
    const token = lastLink('tenant/invite')
    const res = await request(app).post(`/api/invites/${token}/sign`).set(sara.auth).send({ signature: 'Sara Ahmed', agree: true, hash: 'a'.repeat(64) })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('contract_changed')
  })

  test('the contract is frozen when sent: renaming the property later does not change it', async () => {
    const p = await addFlat()
    const created = await invite(p.id)
    await request(app).patch(`/api/properties/${p.id}`).set(khalid.auth).send({ name: 'Flat 12A' }).expect(200)
    const view = await request(app).get(`/api/invites/${lastLink('tenant/invite')}`).set(sara.auth)
    expect(view.body.lease.terms.property.name).toBe('Flat 12')
    expect(view.body.lease.contract.hash).toBe(created.body.lease.contract.hash)
  })

  test('someone else cannot open or sign the invite', async () => {
    const p = await addFlat()
    await invite(p.id)
    const token = lastLink('tenant/invite')
    await request(app).get(`/api/invites/${token}`).set(stranger.auth).expect(403)
    const res = await request(app).post(`/api/invites/${token}/sign`).set(stranger.auth).send({ signature: 'Someone Else', agree: true, hash: 'a'.repeat(64) })
    expect(res.status).toBe(403)
  })

  test('an invite can be answered only once', async () => {
    const p = await addFlat()
    await invite(p.id)
    const token = lastLink('tenant/invite')
    await request(app).post(`/api/invites/${token}/decline`).set(sara.auth).expect(200)
    const res = await sign(token)
    expect(res.status).toBe(404)
  })

  test('the tenant can also answer from the home screen, by lease id', async () => {
    const p = await addFlat()
    const created = await invite(p.id)
    const id = created.body.lease.id
    await request(app).get(`/api/invites/${id}`).set(stranger.auth).expect(403)
    expect((await sign(id)).status).toBe(200)
  })

  test('only the two parties can open the lease, and they see each other\'s phone for WhatsApp', async () => {
    const p = await addFlat()
    const created = await invite(p.id, { ...lease, tenantPhone: '+973 3333 4444' })
    const id = created.body.lease.id
    const res = await request(app).get(`/api/leases/${id}`).set(khalid.auth).expect(200)
    expect(res.body.lease.tenantPhone).toBe('+973 3333 4444')
    await request(app).get(`/api/leases/${id}`).set(stranger.auth).expect(404)
  })

  test('resending the invite makes the old link stop working', async () => {
    const p = await addFlat()
    const created = await invite(p.id)
    const oldToken = lastLink('tenant/invite')
    const resent = await request(app).post(`/api/leases/${created.body.lease.id}/invite`).set(khalid.auth).expect(200)
    expect(resent.body.inviteUrl).toContain(lastLink('tenant/invite'))
    await request(app).get(`/api/invites/${oldToken}`).set(sara.auth).expect(404)
  })
})

describe('home screens (FR-11)', () => {
  test('landlord numbers count properties, active leases, invites and vacant homes', async () => {
    const p = await addFlat()
    await addFlat({ ...flat, name: 'Villa 2', type: 'villa' })
    await invite(p.id)
    await sign(lastLink('tenant/invite'))
    const res = await request(app).get('/api/dashboard/landlord').set(khalid.auth).expect(200)
    expect(res.body).toMatchObject({ properties: 2, activeLeases: 1, pendingInvites: 0, vacant: 1 })
  })

  test('tenant numbers show the active lease and open invites', async () => {
    const p = await addFlat()
    await invite(p.id)
    let res = await request(app).get('/api/dashboard/tenant').set(sara.auth)
    expect(res.body).toMatchObject({ activeLeaseId: null, pendingInvites: 1 })
    await sign(lastLink('tenant/invite'))
    res = await request(app).get('/api/dashboard/tenant').set(sara.auth)
    expect(res.body.activeLeaseId).toEqual(expect.any(String))
  })
})

describe('drawn signatures and the public contract check', () => {
  // a real 1x1 PNG, padded past the 100-byte minimum with a text chunk
  const png = (() => {
    const zlib = require('zlib')
    const crc = (buf) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } let x = 0xffffffff; for (const b of buf) x = t[(x ^ b) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0 }
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]) }
    const ihdr = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0])
    const idat = zlib.deflateSync(Buffer.from([0, 0, 0, 0, 0]))
    const body = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('tEXt', Buffer.from('Comment\0signature pad test image for tenancy')), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
    return `data:image/png;base64,${body.toString('base64')}`
  })()

  test('the landlord can draw a signature instead of typing; a fake image is refused', async () => {
    const p = await addFlat()
    const bad = await invite(p.id, { ...lease, signMethod: 'draw', signature: 'data:image/png;base64,aGVsbG8=' })
    expect(bad.status).toBe(400)
    expect(bad.body.error.details.signature).toBe('Draw your signature in the box')
    const ok = await invite(p.id, { ...lease, signMethod: 'draw', signature: png })
    expect(ok.status).toBe(201)
    expect(ok.body.lease.contract.landlordSignMethod).toBe('draw')
  })

  test('the tenant can draw too, the drawing comes back only with the full lease, and the QR check confirms it', async () => {
    const p = await addFlat()
    await invite(p.id)
    const key = lastLink('tenant/invite')
    const view = await request(app).get(`/api/invites/${key}`).set(sara.auth)
    const signed = await request(app).post(`/api/invites/${key}/sign`).set(sara.auth)
      .send({ signMethod: 'draw', signature: png, agree: true, hash: view.body.lease.contract.hash })
    expect(signed.status).toBe(200)
    expect(signed.body.lease.signatures.tenant).toBe(png)
    const list = await request(app).get(`/api/properties/${p.id}`).set(khalid.auth)
    expect(JSON.stringify(list.body)).not.toContain('base64')

    const { id, contract: { hash } } = signed.body.lease
    const check = await request(app).get(`/api/verify/${id}/${hash}`)
    expect(check.body).toMatchObject({ valid: true, tenantName: 'Sara Ahmed', status: 'active' })
    const wrong = await request(app).get(`/api/verify/${id}/${'0'.repeat(64)}`)
    expect(wrong.body).toEqual({ valid: false })
    expect((await request(app).get(`/api/verify/${id}/short`)).status).toBe(400)
  })
})
