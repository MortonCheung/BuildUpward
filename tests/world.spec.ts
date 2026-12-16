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
