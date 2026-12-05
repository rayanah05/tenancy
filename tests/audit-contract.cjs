// axe (WCAG 2.1 AA) on the contract page and the 'end the lease early' form, English and Arabic, phone size
// Needs the demo API and `npm run dev:live`.
const { chromium } = require('playwright')
const { AxeBuilder } = require('@axe-core/playwright')
;(async () => {
  const b = await chromium.launch(); const APP = 'http://localhost:5173'; let total = 0
  for (const lang of ['en', 'ar']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage()
    await p.addInitScript((l) => localStorage.setItem('tenancy-lang', l), lang)
    await p.goto(APP + '/login'); await p.locator('input[type=email]').fill('sara@demo.bh'); await p.locator('input[type=password]').fill('tenancy123')
    await p.locator('form button[type=submit]').click(); await p.waitForURL((u) => !u.pathname.startsWith('/login'))
    await p.goto(APP + '/tenant/lease'); await p.locator('a[href^="/contract/"]').first().click(); await p.waitForLoadState('networkidle')
    // the account's saved language wins at login, so switch here for the Arabic pass
    if (lang === 'ar') { await p.getByRole('button', { name: /العربية/ }).first().click(); await p.waitForTimeout(300) }
    const scan = async (label) => { await p.waitForTimeout(1200) /* let entrance animations finish */; const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze(); total += r.violations.length; r.violations.forEach((v) => console.log(lang, label, v.id, v.nodes[0].target.join(' '))) }
    await scan('contract')
    await p.locator('main button').filter({ hasText: lang === 'en' ? 'Request to end' : 'طلب إنهاء' }).click(); await scan('ask form')
    await p.screenshot({ path: `/home/claude/fp/ending-${lang}.png`, fullPage: true })
    await ctx.close()
  }
  console.log('violations', total); await b.close()
})()
