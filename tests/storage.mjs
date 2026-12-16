import { chromium } from '@playwright/test'
import { execSync } from 'node:child_process'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chromium' })
try {
  const p = await b.newPage()
  const url = process.env.BU_PREVIEW + '?final=1&stress=1000&seed=41&draft=1'
  await p.goto(url)
  assert.equal(
    await p.locator('meta[name=bu-head]').getAttribute('content'),
    execSync('git rev-parse HEAD').toString().trim(),
  )
  assert.equal(await p.locator('meta[name=build-upward]').getAttribute('content'), 'BU-night-02:production')
  await p.waitForSelector('main[data-height="6"]', { timeout: 4000 })
  assert.equal(await p.evaluate(() => !!window.__bu), false)
  await p.route('**/empty.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }))
  for (const invalid of ['{', '{}', '']) {
    await p.goto(process.env.BU_PREVIEW + 'empty.html')
    await p.evaluate((s) => localStorage.setItem('bu-main', s), invalid)
    await p.goto(url)
    await p.getByText('存档读取失败', { exact: false }).waitFor({ timeout: 2000 })
    console.log('rejected', JSON.stringify(invalid))
    await p.reload()
    assert.equal(await p.evaluate(() => localStorage.getItem('bu-main')), invalid)
  }
  console.log('prod debug blocked, 3 invalid saves preserved')
} finally {
  await b.close()
}
