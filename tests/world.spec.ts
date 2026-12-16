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
const stats = (p: Page) => p.evaluate(() => (window as any).__bu.stats())
async function shot(p: Page, name: string) {
  if (process.env.EVIDENCE) await p.screenshot({ path: 'reports/staged/02/' + name + '.png' })
}
test('02.01 区域随自由观察往返', async ({ page: p }) => {
  await start(p)
  expect((await stats(p)).environment).toEqual([{ id: 'home', weight: 1 }])
  await shot(p, 'home')
  await p.mouse.move(755, 680)
  await p.mouse.wheel(0, 700)
  await p.waitForTimeout(350)
  const s = await stats(p)
  const dx = s.pose.floor * 26
  for (const dir of [1, -1]) {
    const x = 720 + (dx * dir) / 2
    await p.mouse.move(x, 330)
    await p.mouse.down()
    await p.mouse.move(x - dx * dir, 330, { steps: 15 })
    await p.mouse.up()
    await p.waitForTimeout(150)
    expect((await stats(p)).environment[0].id).toBe(dir === 1 ? 'city' : 'home')
    await expect(p.locator('main')).toHaveAttribute('data-selected', '0')
  }
})
test('02.02 视差与静止预算', async ({ browser, browserName }) => {
  const c = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: 'test-results/movie' },
  })
  const p = await c.newPage()
  await start(p)
  const a = await stats(p)
  await p.mouse.move(410, 320)
  await p.mouse.down()
  await p.mouse.move(580, 385, { steps: 24 })
  await p.mouse.up()
  await p.waitForTimeout(180)
  const b = await stats(p)
  expect(b.cityOffset - a.cityOffset).toBeCloseTo(170 * 0.15)
  expect(b.groundOrigin - a.groundOrigin).toBeCloseTo(170)
  await p.mouse.wheel(0, 480)
  await p.waitForTimeout(400)
  await p.mouse.wheel(0, -260)
  await p.waitForTimeout(400)
  await p.keyboard.press('r')
  await p.waitForTimeout(750)
  const d = await stats(p)
  await p.waitForTimeout(1000)
  const e = await stats(p)
  expect(e.pose).toEqual(a.pose)
  expect(e.texturePixels).toBe(a.texturePixels)
  console.log('budget', e.texturePixels, e.objects, e.renders - d.renders)
  await c.close()
  if (process.env.EVIDENCE && browserName === 'chromium')
    await p.video()!.saveAs('reports/staged/02/parallax.webm')
})
test('02.04 资源替换不改变命中与运动', async ({ page: p }) => {
  const runs = []
  for (const skin of ['quarry', 'graphite']) {
    await start(p, '&skin=' + skin)
    const path = '/src/render/catalog.ts'
    const names = await p.evaluate(async (path) => Object.keys((await import(path)).assets), path)
    expect(names).toContain('home.cloud')
    await p.waitForTimeout(400)
    await shot(p, skin)
    const box = await p.getByTestId('lift').boundingBox()
    await p.keyboard.down('Space')
    await p.waitForSelector('main[data-charge="1"]')
    await p.keyboard.up('Space')
    await p.waitForSelector('main[data-phase=idle]')
    runs.push([box, await p.locator('main').getAttribute('data-coins')])
  }
  expect(runs[0]).toEqual(runs[1])
})
