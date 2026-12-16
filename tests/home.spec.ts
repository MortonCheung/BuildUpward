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
