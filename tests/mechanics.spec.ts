import { test, expect, type Page } from '@playwright/test'
import { execSync } from 'node:child_process'
async function start(p: Page, q = '') {
  await p.goto('/?seed=41' + q)
  await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
    'content',
    execSync('git rev-parse HEAD').toString().trim(),
  )
  await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
    'content',
    'BU-night-02:' + process.cwd(),
  )
  await p.waitForSelector('main[data-phase=idle]')
}
test('03.02 饱和路段双程入账', async ({ page: p, browserName }) => {
  await start(p, '&stress=36&final=1')
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=down]')
  const balance = async () => Number(await p.locator('main').getAttribute('data-coins'))
  const up = await balance()
  expect(up).toBeGreaterThan(0)
  await p.waitForTimeout(430)
  if (browserName === 'chromium' && process.env.EVIDENCE)
    await p.screenshot({ path: 'reports/staged/03/pass.png' })
  await p.waitForSelector('main[data-delivered=true]')
  expect(await balance()).toBeGreaterThan(up)
})
test('03.05 双向拖尾十连击', async ({ browser, browserName }) => {
  test.setTimeout(50000)
  const c = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: 'test-results/movie', size: { width: 1280, height: 720 } },
  })
  const p = await c.newPage()
  await start(p, '&speed=3')
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  for (let n = 0; n <= 10; n++) {
    await p.waitForSelector('main[data-flight="' + (n + 1) + '"][data-phase=up]')
    await p.waitForFunction(() => document.querySelector('main')?.dataset.qte === 'true')
    if (n < 10) await p.keyboard.press('Space')
  }
  await p.waitForSelector('main[data-phase=idle]')
  expect(await p.evaluate(() => (window as any).__bu.stats().trailPx)).toBe(0)
  await c.close()
  if (browserName === 'chromium' && process.env.EVIDENCE)
    await p.video()!.saveAs('reports/staged/03/trails.webm')
})
