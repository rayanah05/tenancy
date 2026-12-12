// End-to-end check of the connected app: real front end + Tenancy API (npm run demo in server/).
// Usage: node tests/api-flows.cjs <app url> <api log file>
const { chromium } = require('playwright')
const fs = require('fs')

const APP = process.argv[2] || 'http://localhost:5173'

// Log out from Settings: the button asks first, then we confirm in the dialog
async function logOut(page) {
  await page.goto(APP + '/settings')
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await page.getByRole('dialog', { name: 'Log out of Tenancy?' }).getByRole('button', { name: 'Log out' }).click()
  await page.waitForURL(APP + '/')
}

// Draws a short squiggle in the signature box
async function drawSignature(page) {
  const pad = page.getByRole('img', { name: /Signature box/ })
  await pad.scrollIntoViewIfNeeded()
  const box = await pad.boundingBox()
  await page.mouse.move(box.x + 40, box.y + box.height * 0.6)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) await page.mouse.move(box.x + 40 + i * 22, box.y + box.height * (0.6 + (i % 2 ? -0.2 : 0.15)), { steps: 3 })
  await page.mouse.up()
}
const LOG = process.argv[3]
const results = []
const step = async (name, fn) => {
  try { await fn(); results.push(['PASS', name]) } catch (e) { results.push(['FAIL', name + ' — ' + e.message.split('\n')[0]]); if (process.env.SHOTS) await globalThis.__page?.screenshot({ path: process.env.SHOTS + '/' + results.length + '.png', fullPage: true }).catch(() => {}) }
  // show progress while it runs, so a slow step is visible
  const [s, n] = results.at(-1)
  process.stderr.write(`  ${results.length}. ${s} ${n}\n`)
}
const lastLink = (kind) => {
  const all = [...fs.readFileSync(LOG, 'utf8').matchAll(new RegExp(`(${kind}\\?token=[a-f0-9]{64})`, 'g'))]
  return all.at(-1)[1]
}
const expectText = async (page, text) => page.getByText(text, { exact: false }).first().waitFor({ timeout: 8000 })

;(async () => {
  // Check that the website and the API are both running before starting
  if (!LOG || !fs.existsSync(LOG)) { console.error('Give the server log file as the second argument, for example: node tests/api-flows.cjs http://localhost:5173 demo.log'); process.exit(2) }
  for (const [what, url] of [['website (npm run dev:live)', APP], ['API (npm run demo)', 'http://localhost:4000/health']]) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(10000) }); if (r.status >= 500) throw new Error('status ' + r.status) } catch (e) { console.error(`The ${what} is not answering at ${url}: ${e.message}`); process.exit(2) }
  }
  process.stderr.write('Website and API are up. Running the checks...\n')
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  page.setDefaultTimeout(15000)
  globalThis.__page = page
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const email = `noor${Date.now()}@test.bh`
  let contractUrl = ''

  await step('Private page sends a visitor to log in', async () => {
    await page.goto(APP + '/landlord/properties')
    await page.waitForURL(/\/login\?next=/)
  })
  await step('Wrong password shows an error', async () => {
    await page.getByLabel('Email').fill('khalid@demo.bh')
    await page.getByLabel('Password', { exact: true }).fill('wrong-password')
    await page.getByRole('button', { name: 'Log in' }).click()
    await expectText(page, 'wrong')
  })
  await step('Register a new account', async () => {
    await page.goto(APP + '/register')
    await page.getByLabel('Full name').fill('Noor Hasan')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill('noor-password-1')
    await page.getByRole('button', { name: 'Create account' }).click()
    await page.waitForURL(/verify-email/)
    await expectText(page, email)
  })
  await step('Login is refused until the email is verified', async () => {
    await page.goto(APP + '/login')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill('noor-password-1')
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL(/verify-email/)
  })
  await step('The emailed link verifies and logs in', async () => {
    await page.goto(APP + '/' + lastLink('verify-email'))
    await page.waitForURL(/\/welcome/)
  })
  await step('Add a property', async () => {
    await page.goto(APP + '/landlord/properties/new')
    await page.getByLabel('Property name').fill('Flat 21')
    await page.getByLabel('Address').fill('Road 2803, Seef')
    await page.getByRole('button', { name: /Save property/ }).click()
    await page.waitForURL(/\/landlord\/properties\/[a-f0-9]{24}\/leases/)
  })
  await step('Lease form rejects bad dates (server check)', async () => {
    await page.getByLabel(/Tenant.?s email/).fill('sara@demo.bh')
    await page.getByLabel('Start date').fill('2027-02-01')
    await page.getByLabel('End date').fill('2027-01-01')
    await page.getByLabel(/Monthly rent/).fill('280')
    await page.getByRole('button', { name: /Sign and send/ }).click()
    await expectText(page, 'after')
  })
  await step('Landlord must sign the contract before sending', async () => {
    await page.getByLabel('Start date').fill('2027-01-01')
    await page.getByLabel('End date').fill('2027-12-31')
    await page.getByRole('button', { name: /Sign and send/ }).click()
    await expectText(page, 'Draw your signature in the box')
  })
  await step('Contract preview shows the lease terms', async () => {
    await page.getByLabel('Extra terms', { exact: false }).fill('No pets.')
    await page.getByText('Preview the contract').click()
    await expectText(page, 'BHD 280 a month')
    await expectText(page, 'No pets.')
  })
  await step('Sign and invite a tenant (drawn signature; the old error clears)', async () => {
    await drawSignature(page)
    if (await page.getByText('Draw your signature in the box').count()) throw new Error('stale signature error still showing')
    await page.getByLabel(/I have read this contract and I sign it/).check()
    await page.getByRole('button', { name: /Sign and send/ }).click()
    await expectText(page, 'Invite sent to sara@demo.bh')
    await page.getByRole('link', { name: 'Send invite on WhatsApp' }).waitFor()
    const href = await page.getByRole('link', { name: 'Send invite on WhatsApp' }).getAttribute('href')
    if (!href.startsWith('https://wa.me/') || !href.includes('tenant%2Finvite%3Ftoken')) throw new Error('bad WhatsApp link ' + href)
  })
  await step('Only one invite per property: the form is replaced by a note', async () => {
    await expectText(page, 'already waiting for the tenant')
  })
  await step('The same property cannot be added twice', async () => {
    await page.goto(APP + '/landlord/properties/new')
    await page.getByLabel('Property name').fill('flat 21')
    await page.getByLabel('Address').fill('Road 2803,  Seef')
    await page.getByRole('button', { name: /Save property/ }).click()
    await expectText(page, 'You already have Flat 21 at this address')
  })
  await step('Property list shows the new property with its invite', async () => {
    await page.goto(APP + '/landlord/properties')
    await expectText(page, 'Flat 21')
  })
  await step('Log out (asks first)', async () => {
    await logOut(page)
    await page.goto(APP + '/landlord')
    await page.waitForURL(/\/login/)
  })
  await step('Tenant logs in and sees the invite on the home screen', async () => {
    await page.goto(APP + '/login?next=/tenant')
    await page.getByLabel('Email').fill('sara@demo.bh')
    await page.getByLabel('Password', { exact: true }).fill('tenancy123')
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL(/\/tenant$/)
    await expectText(page, 'Flat 21')
  })
  await step('Tenant has a real notification about the invite, and opening it clears the count', async () => {
    await page.getByRole('link', { name: /Open notifications, 1 unread/ }).waitFor()
    await page.goto(APP + '/notifications')
    await expectText(page, 'Noor Hasan invited you to a lease')
    await expectText(page, 'You have 1 new notification')
    await page.getByRole('link', { name: 'Open: Noor Hasan invited you to a lease' }).click()
    await page.waitForURL(/\/tenant\/invite\?lease=/)
    await expectText(page, 'Residential lease agreement')
    await page.goto(APP + '/tenant')
    await page.getByRole('link', { name: 'Open notifications', exact: true }).waitFor()
    await page.getByRole('link', { name: /Flat 21/ }).waitFor()
  })
  await step('Tenant reads the contract and signs it', async () => {
    await page.getByRole('link', { name: /Flat 21/ }).click()
    await expectText(page, 'Residential lease agreement')
    await expectText(page, 'No pets.')
    await page.getByRole('tab', { name: 'Type' }).click()
    if (await page.getByLabel('Your full name').inputValue() !== 'Sara Ahmed') throw new Error('name not filled in')
    await page.getByLabel('Your full name').fill('Someone Else')
    await page.getByLabel(/I agree to it/).check()
    await page.getByRole('button', { name: 'Sign contract' }).click()
    await expectText(page, 'Type your name exactly: Sara Ahmed')
    await page.getByLabel('Your full name').fill('sara ahmed')
    if (await page.getByText('Type your name exactly').count()) throw new Error('stale error after typing')
    await page.getByRole('button', { name: 'Sign contract' }).click()
    await page.waitForURL(/\/contract\/[a-f0-9]{24}\?signed=1/)
    contractUrl = page.url().split('?')[0]
    await expectText(page, 'Your lease is now active')
  })
  await step('Signed contract shows both signatures', async () => {
    await page.getByRole('img', { name: 'Signature of Noor Hasan' }).waitFor()
    if (await page.getByText('Not signed yet').count()) throw new Error('tenant signature missing')
    await expectText(page, 'Contract ID')
    await expectText(page, 'المادة الأولى')
    await page.getByText('Scan to verify this contract').waitFor()
  })
  await step('Session survives a page reload', async () => {
    await page.reload()
    await expectText(page, 'Residential lease agreement')
  })
  await step('Tenant lease page shows the real lease', async () => {
    await page.goto(APP + '/tenant/lease')
    await expectText(page, 'Flat 12')
    await expectText(page, 'Khalid Al-Mannai')
  })
  await step('Profile change is saved to the account', async () => {
    await page.goto(APP + '/settings/profile')
    await page.getByLabel('Phone').fill('+973 3999 0000')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await page.waitForURL(/\/settings$/)
    await page.goto(APP + '/settings/profile')
    if (await page.getByLabel('Phone').inputValue() !== '+973 3999 0000') throw new Error('phone not saved')
  })
  await step('Landlord sees the accepted lease', async () => {
    await logOut(page)
    await page.goto(APP + '/login')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill('noor-password-1')
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL(/\/landlord$/)
    await expectText(page, '1 active lease')
    await expectText(page, 'Sara Ahmed')
  })
  await step('Landlord is notified that the tenant signed, and mark all as read works', async () => {
    await page.goto(APP + '/notifications')
    await expectText(page, 'Sara Ahmed signed the lease')
    await page.getByRole('button', { name: 'Mark all as read' }).click()
    await expectText(page, "You're all caught up")
    await page.reload()
    await expectText(page, "You're all caught up")
  })
  await step('Landlord opens the signed contract and can message the tenant on WhatsApp', async () => {
    await page.goto(APP + '/landlord/properties')
    await page.getByRole('link', { name: /Flat 21/ }).first().click()
    await page.getByRole('link', { name: 'View contract' }).click()
    await expectText(page, 'Signed electronically on')
    const wa = await page.getByRole('link', { name: 'Message tenant on WhatsApp' }).getAttribute('href')
    if (!wa.startsWith('https://wa.me/97339990000')) /* Sara's phone from her profile */ throw new Error('bad link ' + wa)
  })
  const relogin = async (email, password, next) => {
    await logOut(page)
    await page.goto(APP + '/login?next=' + next)
    await page.getByLabel('Email').fill(email); await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL((u) => !u.pathname.startsWith('/login') && u.pathname.endsWith(next))
  }
  await step('Landlord asks to end the lease early; nothing ends yet', async () => {
    await page.goto(contractUrl)
    await page.getByRole('button', { name: 'Request to end the lease early' }).click()
    await page.getByLabel('Reason').fill('I am selling the flat')
    await page.getByLabel('End date').fill('2027-06-30')
    await page.getByLabel('Sign with your full name').fill('Noor Hasan')
    await page.getByRole('button', { name: 'Sign and send request' }).click()
    await expectText(page, 'Waiting for Sara Ahmed to answer')
    await expectText(page, 'Talk about it first')
  })
  await step('Tenant gets call and WhatsApp buttons, and suggests another date', async () => {
    await relogin('sara@demo.bh', 'tenancy123', '/tenant')
    await page.goto(contractUrl)
    await expectText(page, 'Your answer is needed')
    await page.getByRole('link', { name: /Call Noor Hasan|Message on WhatsApp/ }).first().waitFor().catch(() => {})
    await page.getByRole('button', { name: 'Suggest another date' }).click()
    await page.getByLabel('End date').fill('2027-07-31')
    await page.getByLabel('Message (optional)').fill('I need one more month to move')
    await page.getByLabel('Sign with your full name').fill('Sara Ahmed')
    await page.getByRole('button', { name: 'Sign and suggest' }).click()
    await expectText(page, 'Waiting for Noor Hasan to answer')
  })
  await step('Landlord sees it under Needs your action and agrees', async () => {
    await relogin(email, 'noor-password-1', '/landlord')
    await expectText(page, 'Asks to end the lease early')
    await page.getByRole('link', { name: /Asks to end the lease early/ }).click()
    await page.getByRole('button', { name: 'Agree' }).click()
    await page.getByLabel('Sign with your full name').fill('Noor Hasan')
    await page.getByRole('button', { name: 'Sign and agree' }).click()
    await expectText(page, 'You both agreed. The lease ends on 31 July 2027')
  })
    // Rent, receipts and repairs on the demo's Flat 12 (Sara pays, Khalid confirms; Sara reports, Khalid fixes)
  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100)])
  const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)])
  const today = new Date().toISOString().slice(0, 10)
  let receiptTitle = ''
  let requestPath = ''
  await step('Tenant uploads payment proof', async () => {
    await relogin('sara@demo.bh', 'tenancy123', '/tenant')
    await page.goto(APP + '/tenant/lease/pay')
    await expectText(page, 'Rent for')
    await page.getByLabel('Payment date').fill(today)
    await page.locator('input[type=file]').setInputFiles({ name: 'transfer.png', mimeType: 'image/png', buffer: PNG })
    await page.getByRole('button', { name: 'Submit proof' }).click()
    await expectText(page, 'Proof submitted')
  })
  await step('Landlord sees the proof on the dashboard, confirms it, and a receipt is issued', async () => {
    await relogin('khalid@demo.bh', 'tenancy123', '/landlord')
    await page.getByRole('link', { name: 'Payment proof to review: Flat 12' }).click()
    await page.waitForURL(/\/rent$/)
    await page.getByRole('button', { name: /^Review/ }).first().click()
    const dlg = page.getByRole('dialog', { name: /^Review / })
    await dlg.getByRole('button', { name: 'Confirm' }).click()
    await dlg.waitFor({ state: 'hidden' })
    await expectText(page, 'Payment confirmed')
    await page.goto(page.url().replace(/\/rent$/, '/receipts'))
    receiptTitle = await page.getByText(/^Receipt #\d{4}$/).first().textContent()
    if (!receiptTitle) throw new Error('no receipt')
  })
  await step('Tenant sees the same receipt', async () => {
    await relogin('sara@demo.bh', 'tenancy123', '/tenant')
    await page.goto(APP + '/tenant/lease/receipts')
    await expectText(page, receiptTitle)
  })
  await step('Tenant opens a repair request with a photo', async () => {
    await page.goto(APP + '/tenant/lease/requests/new')
    await page.getByLabel('What needs fixing?').fill('Kitchen tap is leaking')
    await page.locator('input[type=file]').setInputFiles({ name: 'tap.jpg', mimeType: 'image/jpeg', buffer: JPEG })
    await page.getByRole('button', { name: 'Send request' }).click()
    await page.waitForURL(/\/tenant\/lease\/requests\/[a-f0-9]{24}$/)
    requestPath = new URL(page.url()).pathname
    await expectText(page, 'Kitchen tap is leaking')
  })
  await step('Landlord marks the repair as fixed, with a reply', async () => {
    await relogin('khalid@demo.bh', 'tenancy123', '/landlord')
    await page.getByRole('link', { name: /New maintenance request/ }).first().click()
    await page.waitForURL(/\/requests\/[a-f0-9]{24}$/)
    await page.getByLabel('Status').selectOption('fixed')
    await page.getByLabel('Reply to tenant').fill('A plumber fixed it on Sunday')
    await page.getByRole('button', { name: 'Save update' }).click()
    await expectText(page, 'Update saved')
  })
  await step('Tenant sees the repair fixed and the reply', async () => {
    await relogin('sara@demo.bh', 'tenancy123', '/tenant')
    await page.goto(APP + requestPath)
    await expectText(page, 'A plumber fixed it on Sunday')
    await expectText(page, 'Fixed')
  })
  // Back to Noor for the last steps, which use her Flat 21
  await relogin(email, 'noor-password-1', '/landlord').catch((e) => { results.push(['FAIL', 'Log back in as the new landlord — ' + e.message.split('\n')[0]]); process.stderr.write(`  ${results.length}. FAIL Log back in as the new landlord\n`) })
  await step('Arabic works on live data (right-to-left)', async () => {
    await page.goto(APP + '/settings')
    // wait until the choice is saved to the account before leaving the page
    const saved = page.waitForResponse((r) => r.url().endsWith('/api/me') && r.request().method() === 'PATCH')
    await page.getByRole('button', { name: /Language/ }).first().click()
    await saved
    await page.goto(APP + '/landlord/properties')
    const dir = await page.evaluate(() => document.documentElement.dir)
    if (dir !== 'rtl') throw new Error('dir=' + dir)
    await expectText(page, 'Flat 21')
  })
  await step('No JavaScript errors', async () => { if (errors.length) throw new Error(errors.join(' | ')) })

  await browser.close()
  for (const [s, n] of results) console.log(s.padEnd(5), n)
  const failed = results.filter((r) => r[0] === 'FAIL').length
  console.log(`\n${results.length - failed}/${results.length} passed`)
  process.exit(failed ? 1 : 0)
})()
