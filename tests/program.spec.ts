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
test('P02.01 隔离跳转与重置', async ({ page: p }) => {
  await start(p)
  await p.evaluate(() => localStorage.setItem('bu-main', 'sentinel'))
  await start(p, '&lab=1&stage=4&coins=0&speed=3&campaign=1')
  const main = p.locator('main')
  await expect(main).toHaveAttribute('data-selected', '5')
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=up]')
  await p.evaluate(() => (window as any).__bu.reset())
  await p.waitForFunction(() => document.querySelector('main')?.dataset.flight === '0')
  expect(await p.evaluate(() => localStorage.getItem('bu-main'))).toBe('sentinel')
  await expect(main).toHaveAttribute('data-selected', '5')
})
