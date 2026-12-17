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
test('P06.04 导出导入及确认重置', async ({ page: p }) => {
  await start(p, '&campaign=1&lab=1&coins=50')
  const settings = p.getByRole('button', { name: '混音设置' })
  await settings.click()
  const dl = p.waitForEvent('download')
  await p.getByText('导出存档').click()
  const file = await (await dl).path()
  p.on('dialog', (d) => d.accept())
  await Promise.all([p.waitForEvent('load'), p.locator('.settings input[type=file]').setInputFiles(file)])
  await expect(p.locator('main')).toHaveAttribute('data-coins', '50')
  await settings.click()
  await Promise.all([p.waitForEvent('load'), p.getByText('重置进度').click()])
  await expect(p.locator('main')).toHaveAttribute('data-coins', '50')
  expect(
    await p.evaluate(() => localStorage.getItem('bu-lab:' + location.search + '.beforeReplace')),
  ).toBeTruthy()
})
test('P07.01 面板拒绝非法配置并应用新局', async ({ page: p }) => {
  await start(p, '&lab=1')
  await p.getByText('实验', { exact: true }).click()
  await p.getByLabel('金币', { exact: true }).fill('-3')
  await p.getByText('应用', { exact: true }).click()
  await expect(p.locator('dialog output').first()).toContainText('超出范围')
  await p.getByLabel('金币', { exact: true }).fill('1234')
  await p.getByText('应用', { exact: true }).click()
  await expect(p.locator('main')).toHaveAttribute('data-coins', '1234')
})
import { presets } from '../src/lab'
test('P07.05 十组预设可恢复及扩展预设', async ({ page: p }) => {
  test.setTimeout(65000)
  for (const { query } of presets) {
    await start(p, query.slice('?lab=1&seed=41'.length) + '&lab=1')
    const main = p.locator('main')
    const selected = await main.getAttribute('data-selected')
    if (query.includes('pending')) await expect(p.getByTestId('prize')).toContainText('领取')
    await p.reload()
    await expect(main).toHaveAttribute('data-selected', selected!)
    if (query.includes('pending')) await expect(p.getByTestId('prize')).toContainText('领取')
  }
})
test('P08.02 打开实验面板取消蓄力，空格松开不穿透', async ({ page: p }) => {
  await start(p, '&lab=1')
  await p.keyboard.down('Space')
  await p.waitForTimeout(260)
  await p.getByText('实验', { exact: true }).click()
  await p.keyboard.up('Space')
  await p.keyboard.press('ArrowLeft')
  await p.keyboard.press('Escape')
  await expect(p.locator('main')).toHaveAttribute('data-flight', '0', { timeout: 600 })
  await expect(p.locator('main')).toHaveAttribute('data-phase', 'idle')
})

import oldFlight from './fixtures/ff18181.json' with { type: 'json' }
test('R01.02 四格上升旧档续飞并只迁移一次', async ({ page: p }) => {
  const suffix = '&lab=1&campaign=1&fine=1'
  const key = 'bu-lab:?seed=41' + suffix
  const raw = JSON.stringify(oldFlight.save)
  await start(p)
  await p.evaluate(([k, text]) => localStorage.setItem(k, text), [key, raw])
  await start(p, suffix)
  await p.reload()
  await p.waitForSelector('main[data-phase=idle]')
  const saved = await p.evaluate(
    (k) => [localStorage.getItem(k), localStorage.getItem(k + '.beforeWork20')],
    key,
  )
  expect(saved[1]).toBe(raw)
  const s = JSON.parse(saved[0]!)
  expect(s.revision).toBe(3)
  expect(s.sites[0].topK).toEqual(oldFlight.top.flatMap((h) => Array(5).fill(h)))
  expect(s.coins).toBe(oldFlight.expected)
  await p.reload()
  await p.waitForSelector('main[data-phase=idle]')
  expect(await p.evaluate((k) => JSON.parse(localStorage.getItem(k)!).coins, key)).toBe(oldFlight.expected)
})
