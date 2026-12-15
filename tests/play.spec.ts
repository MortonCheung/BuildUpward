import { test, expect, type Page } from '@playwright/test'

const game = (page: Page) => page.getByTestId('game')
const lift = (page: Page) => page.getByTestId('lift')
const read = async (page: Page, key: string) => {
  const value = await game(page).getAttribute('data-' + key)
  expect(value, key).not.toBeNull()
  return Number(value)
}

// Use rAF polling for short phases such as the landing window.
async function waitFor(page: Page, key: string, value: string) {
  await page.waitForFunction(
    ([key, value]) => document.querySelector<HTMLElement>('[data-testid="game"]')?.dataset[key] === value,
    [key, value],
    { timeout: 8000 },
  )
}

async function pull(page: Page, distance?: number) {
  const box = (await lift(page).boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, distance ? y + distance : page.viewportSize()!.height - 4, { steps: 6 })
  await waitFor(page, 'phase', 'drag')
  if (!distance) await expect.poll(() => read(page, 'charge')).toBe(1)
}

const browserErrors = new WeakMap<Page, string[]>()

test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  browserErrors.set(page, errors)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('requestfailed', (req) => errors.push(req.url() + ' ' + req.failure()?.errorText))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  test.info().annotations.push({ type: 'browser', description: page.context().browser()?.version() })
  await page.goto('/')
  await expect(lift(page)).toBeVisible()
  await waitFor(page, 'phase', 'idle')
})

test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page)).toEqual([])
})

test('轻拉与满拉产生不同高度，返航保留收益并恢复操作', async ({ page }, info) => {
  await page.screenshot({ path: info.outputPath('idle.png') })
  const start = await read(page, 'height')
  const coins = await read(page, 'coins')
  const xp = await read(page, 'xp')
  await lift(page).click()
  await expect(game(page)).toHaveAttribute('data-phase', 'idle')
  await pull(page, 34)
  const charge = await read(page, 'charge')
  expect(charge).toBeGreaterThan(0)
  expect(charge).toBeLessThan(1)
  await page.mouse.up()
  await waitFor(page, 'phase', 'up')
  await waitFor(page, 'phase', 'down')
  const low = await read(page, 'y')
  expect(low).toBeGreaterThan(0)
  await waitFor(page, 'phase', 'idle')
  await waitFor(page, 'qte', 'false')

  await pull(page)
  await page.screenshot({ path: info.outputPath('full.png') })
  await page.mouse.up()
  await waitFor(page, 'phase', 'up')
  // A second press near the base during ascent must not start another drag.
  const base = (await page.getByTestId('base').boundingBox())!
  await page.mouse.click(base.x + base.width / 2, base.y + base.height / 2)
  await waitFor(page, 'phase', 'down')
  expect(await read(page, 'y')).toBeGreaterThan(low)
  expect(await read(page, 'height')).toBeGreaterThan(start)
  expect(await read(page, 'coins')).toBeGreaterThan(coins)
  await page.screenshot({ path: info.outputPath('apex.png') })
  await waitFor(page, 'phase', 'idle')
  await waitFor(page, 'qte', 'false')
  expect(await read(page, 'xp')).toBeGreaterThan(xp)
  expect(await read(page, 'combo')).toBe(0)
  await expect(lift(page)).toBeInViewport()
})

test('连续命中两次，漏点清空连击，升级能购买', async ({ page }, info) => {
  for (const combo of [1, 2, 0]) {
    const coins = await read(page, 'coins')
    await pull(page)
    await page.mouse.up()
    await waitFor(page, 'phase', 'down')
    await waitFor(page, 'qte', 'true')
    if (combo) {
      const box = (await page.getByTestId('base').boundingBox())!
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    }
    await waitFor(page, 'phase', 'idle')
    await waitFor(page, 'qte', 'false')
    expect(await read(page, 'combo')).toBe(combo)
    expect(await read(page, 'coins')).toBeGreaterThan(coins)
    if (combo === 2) await page.screenshot({ path: info.outputPath('combo.png') })
  }
  const upgrade = page.getByTestId('upgrade-0')
  if (!(await upgrade.isVisible())) await page.getByRole('button', { name: /基础升级/ }).click()
  const coins = await read(page, 'coins')
  await upgrade.click()
  await expect.poll(() => read(page, 'coins')).toBeLessThan(coins)
})

test('切换面板和窗口大小后电梯可拉满', async ({ page }, info) => {
  const panel = page.getByRole('button', { name: /基础升级/ })
  const last = page.getByTestId('upgrade-2')
  if ((await panel.getAttribute('aria-expanded')) === 'true') await panel.click()
  await expect(panel).toHaveAttribute('aria-expanded', 'false')
  await panel.click()
  await expect(panel).toHaveAttribute('aria-expanded', 'true')
  for (const [width, height] of [
    [1024, 600],
    [1920, 1080],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(last).toBeInViewport({ ratio: 0.99 })
    await expect(lift(page)).toBeInViewport({ ratio: 0.99 })
    await lift(page).hover()
    const elevator = (await lift(page).boundingBox())!
    const button = (await last.boundingBox())!
    expect(button.x + button.width).toBeLessThan(elevator.x)
    expect(elevator.x).toBeGreaterThan(width / 2)
    await page.screenshot({ path: info.outputPath('size-' + width + '.png') })
    await pull(page)
    await page.mouse.up()
    await waitFor(page, 'phase', 'up')
    await waitFor(page, 'phase', 'idle')
    await waitFor(page, 'qte', 'false')
  }
})

test('拖拽中调整窗口取消蓄力，松开不误弹，之后可重新拖动', async ({ page }) => {
  await pull(page)
  await page.setViewportSize({ width: 1200, height: 800 })
  await waitFor(page, 'phase', 'idle')
  await page.mouse.up()
  expect(await read(page, 'charge')).toBe(0)
  expect(await read(page, 'coins')).toBe(0)
  await pull(page)
  await page.mouse.up()
  await waitFor(page, 'phase', 'up')
  await waitFor(page, 'phase', 'idle')
  expect(await read(page, 'coins')).toBeGreaterThan(0)
})
