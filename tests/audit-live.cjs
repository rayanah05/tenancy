// axe (WCAG 2.1 AA) on the screens that now use live API data, in English and Arabic.
// Needs the demo API and the front end running: node tests/audit-live.cjs http://localhost:5173
const { chromium } = require('playwright')
const { AxeBuilder } = require('@axe-core/playwright')
const APP = process.argv[2] || 'http://localhost:5173'

;(async () => {
  const b = await chromium.launch()
  let total = 0; let checks = 0
  for (const lang of ['en', 'ar']) {
    for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
      const ctx = await b.newContext({ viewport: vp }); const p = await ctx.newPage()
      await p.addInitScript((l) => localStorage.setItem('tenancy-lang', l), lang)
      const check = async (path) => {
        await p.goto(APP + path); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300)
        const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        checks += 1; total += r.violations.length
        for (const v of r.violations) console.log(lang, vp.width, path, v.id, v.nodes[0]?.target?.join(' '))
      }
      await check('/login'); await check('/register'); await check('/forgot-password')
      await p.goto(APP + '/login'); await p.locator('input[type=email]').fill('khalid@demo.bh'); await p.locator('input[type=password]').fill('tenancy123')
      await p.locator('form button[type=submit]').click(); await p.waitForURL(/\/landlord$/)
      await check('/landlord'); await check('/landlord/properties'); await check('/landlord/properties/new'); await check('/settings'); await check('/settings/profile')
      await p.goto(APP + '/landlord/properties'); await p.locator('main a[href*="/landlord/properties/"]').first().click(); await p.waitForTimeout(500)
      const prop = new URL(p.url()).pathname
      await check(prop); await check(prop + '/leases')
      await check('/tenant')
      await ctx.close()
    }
  }
  await b.close()
  console.log(`live page checks: ${checks} | violations: ${total}`)
  process.exit(total ? 1 : 0)
})()
