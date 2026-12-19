// Use a fresh browser context per tier, no game debug hooks.
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { probes, metrics } from './frame-probes.mjs'
const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const server = await preview({ preview: { host: '127.0.0.1', port: 5643, strictPort: true } })
try {
  const browser = await chromium.launch({ channel: 'chromium' })
  try {
    const samples = []
    for (const quality of ['auto', 'low']) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
      const errors = []
      page.on('pageerror', e => errors.push(e.message))
      await page.addInitScript(probes)
      await page.goto(server.resolvedUrls.local[0])
      await page.waitForSelector('main[data-phase=idle]')
      assert.equal(await page.locator('meta[name=bu-head]').getAttribute('content'), head)
      assert.equal(await page.evaluate(() => window.__bu), undefined)
      const settings = page.getByRole('button', {name:'混音设置'})
      await settings.click()
      const toggle = page.getByRole('button', {name:/低画质/})
      assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
      if (quality === 'low') await toggle.click()
      await page.waitForTimeout(250)
      await page.screenshot({path:'reports/revision/R08/perf/' + quality + '.jpg', scale:'css'})
      await settings.click()
      await page.locator('main').evaluate(() => document.activeElement.blur())
      await page.evaluate(() => window.__perf.start())
      const start = performance.now()
      let launches = 0
      do {
        await page.keyboard.down('Space')
        await page.waitForSelector('main[data-charge="1"]')
        await page.keyboard.up('Space')
        await page.waitForSelector('main[data-phase=up]')
        await page.waitForSelector('main[data-phase=idle]')
        launches++
      } while (performance.now() - start < 30000)
      const summary = metrics(await page.evaluate(() => window.__perf.stop()))
      const resources = await page.evaluate(() => window.__perf.data())
      assert.deepEqual(errors, [])
      assert.ok(summary.rendered && resources.texture > 0)
      samples.push({ quality, launches, ...summary, resources })
      await page.close()
    }
    assert.ok(samples[1].resources.canvas[0] < samples[0].resources.canvas[0])
    writeFileSync('reports/revision/R08/perf/tiers.json', JSON.stringify({
      head, browser: browser.version(), viewport: [1440, 900], dpr: 2, samples,
    }, null, 2))
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
