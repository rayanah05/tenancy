// End-to-end check of the connected app: real front end + Tenancy API (npm run demo in server/).
// Usage: node tests/api-flows.cjs <app url> <api log file>
const { chromium } = require('playwright')
const fs = require('fs')

const APP = process.argv[2] || 'http://localhost:5173'
const LOG = process.argv[3]
const results = []
const step = async (name, fn) => {
  try { await fn(); results.push(['PASS', name]) } catch (e) { results.push(['FAIL', name + ' — ' + e.message.split('\n')[0]]) }
}
const lastLink = (kind) => {
  const all = [...fs.readFileSync(LOG, 'utf8').matchAll(new RegExp(`(${kind}\\?token=[a-f0-9]{64})`, 'g'))]
  return all.at(-1)[1]
}
const expectText = async (page, text) => page.getByText(text, { exact: false }).first().waitFor({ timeout: 8000 })

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const email = `noor${Date.now()}@test.bh`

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
    await page.getByRole('button', { name: /Send invite/ }).click()
    await expectText(page, 'after')
  })
  await step('Invite a tenant', async () => {
    await page.getByLabel('Start date').fill('2027-01-01')
    await page.getByLabel('End date').fill('2027-12-31')
    await page.getByRole('button', { name: /Send invite/ }).click()
    await expectText(page, 'Invite sent to sara@demo.bh')
    await page.getByRole('list').getByText('sara@demo.bh').waitFor()
  })
  await step('Property list shows the new property with its invite', async () => {
    await page.goto(APP + '/landlord/properties')
    await expectText(page, 'Flat 21')
  })
  await step('Log out', async () => {
    await page.goto(APP + '/settings')
    await page.getByRole('button', { name: 'Log out' }).click()
    await page.waitForURL(APP + '/')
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
  await step('Tenant opens the invite and accepts', async () => {
    await page.getByRole('link', { name: /Flat 21/ }).click()
    await expectText(page, 'Noor Hasan')
    await expectText(page, 'BHD 280')
    await page.getByRole('button', { name: 'Accept' }).click()
    await page.waitForURL(/\/tenant$/)
  })
  await step('Session survives a page reload', async () => {
    await page.reload()
    await expectText(page, 'Hello')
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
    await page.goto(APP + '/settings'); await page.getByRole('button', { name: 'Log out' }).click(); await page.waitForURL(APP + '/')
    await page.goto(APP + '/login')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill('noor-password-1')
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL(/\/landlord$/)
    await expectText(page, '1 active lease')
    await expectText(page, 'Sara Ahmed')
  })
  await step('Arabic works on live data (right-to-left)', async () => {
    await page.goto(APP + '/settings')
    await page.getByRole('button', { name: /Language/ }).first().click()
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
