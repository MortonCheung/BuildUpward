import { test, expect, type Page } from '@playwright/test'
import { execSync } from 'node:child_process'
async function open(p: Page, q = '') {
  await p.goto('/?seed=41' + q)
  for (const [name, value] of [
    ['bu-head', execSync('git rev-parse HEAD').toString().trim()],
    ['build-upward', 'BU-night-02:' + process.cwd()],
  ])
    await expect(p.locator('meta[name=' + name + ']')).toHaveAttribute('content', value)
  await p.waitForSelector('main[data-phase=idle]')
}
test('01.01 双楼运营实录', async ({ browser, browserName }) => {
  test.setTimeout(45000)
  const c = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: 'test-results/movie', size: { width: 1280, height: 720 } },
  })
  const p = await c.newPage()
  await open(p, '&final=pair&speed=10&campaign=1')
  await p.getByTestId('crew').click()
  await p.getByTestId('overview').click()
  await p.getByTestId('site-1').click()
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-delivered=true]')
  await p.getByTestId('overview').click()
  await p.waitForFunction(() =>
    JSON.parse(localStorage.getItem('bu-lab:' + location.search) ?? 'null')
      ?.sites.slice(0, 2)
      .every((s: any) => s.service.trip >= 3),
  )
  await c.close()
  if (browserName === 'chromium' && process.env.STAGE_RECORD)
    await p.video()!.saveAs('reports/staged/01/stops.webm')
})
