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
  if (process.env.EVIDENCE) await p.screenshot({ path: 'reports/staged/04/' + name + '.png' })
}
test('04.01 居民区三个构图', async ({ page: p }) => {
  await start(p)
  await shot(p, 'day')
  await p.mouse.move(760, 650)
  for (const delta of [550, -900]) {
    await p.mouse.wheel(0, delta)
    await p.waitForTimeout(450)
    await p.mouse.move(700, 340)
    await p.mouse.down()
    await p.mouse.move(810, 340, { steps: 10 })
    await p.mouse.up()
    expect((await stats(p)).environment[0].id).toBe('home')
    await shot(p, delta > 0 ? 'far' : 'near')
  }
})
test('04.02 空场到封顶', async ({ page: p }) => {
  for (const [q, n] of [
    ['&empty', 'empty'],
    ['', 'start'],
    ['&stress=18', 'half'],
    ['&stress=36&final=1', 'roof'],
  ]) {
    await start(p, q)
    await p.waitForTimeout(240)
    await shot(p, n)
    expect((await stats(p)).pose.floor).toBeGreaterThan(0)
  }
})
async function pull(p: Page) {
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=up]')
}
test('04.03 命中与错过', async ({ browser }) => {
  test.setTimeout(50000)
  const c = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: 'test-results/home', size: { width: 1152, height: 720 } },
  })
  const p = await c.newPage()
  await start(p)
  await pull(p)
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-spring="1"]')
  await shot(p, 'coil')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=idle]')
  for (const [s, t] of [
    ['armed', '过早'],
    ['closing', '过晚'],
  ]) {
    await pull(p)
    await p.waitForFunction((s) => document.querySelector('#contact')?.getAttribute('data-stage') === s, s)
    await p.keyboard.press('Space')
    await expect(p.locator('#prompt')).toHaveText(t)
    await p.waitForSelector('main[data-phase=idle]')
    await p.waitForTimeout(350)
  }
  await pull(p)
  for (let i = 0; i < 2; i++) {
    await p.waitForFunction(() => document.querySelector('main')?.dataset.qte === 'true')
    await p.keyboard.press('Space')
    await p.waitForSelector('main[data-phase=up]')
    await shot(p, 'sweep')
  }
  await start(p, '&quality=low&stress=36&final=1')
  await pull(p)
  await p.waitForSelector('main[data-phase=down]')
  await p.waitForTimeout(450)
  await shot(p, 'pass')
  await p.waitForSelector('main[data-delivered=true]')
  await c.close()
  if (process.env.EVIDENCE) await p.video()!.saveAs('reports/staged/04/action.webm')
})
test('04.04 逐层通电运营召回', async ({ browser }) => {
  const c = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: 'test-results/home', size: { width: 1152, height: 720 } },
  })
  const p = await c.newPage()
  await start(p, '&stress=18&final=1')
  await pull(p)
  await p.waitForSelector('main[data-phase=down]')
  await p.waitForTimeout(300)
  await shot(p, 'lights')
  await p.waitForSelector('main[data-delivered=true]')
  await shot(p, 'finish')
  const balance = () => p.locator('main').getAttribute('data-coins')
  await p.waitForTimeout(1200)
  const n = await balance()
  await expect.poll(balance, { timeout: 9000 }).not.toBe(n)
  await shot(p, 'stop')
  await p.getByText('召回电梯').click()
  await expect(p.getByText('可手动弹射')).toBeVisible({ timeout: 9000 })
  await pull(p)
  await p.waitForSelector('main[data-phase=idle]')
  await expect(p.locator('.status')).toHaveText('运营中')
  await c.close()
  if (process.env.EVIDENCE) await p.video()!.saveAs('reports/staged/04/service.webm')
})
test('04.05 HUD', async ({ page: p }) => {
  await start(p)
  for (const [width, height] of [
    [1440, 900],
    [960, 540],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(350)
    await shot(p, 'hud' + width)
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})
