import { test, expect, type Page } from '@playwright/test'
export async function wait(page: Page, key: string, value: string, timeout = 7000) {
  await page.waitForFunction(([k, v]) => document.querySelector('main')?.dataset[k] === v, [key, value], {
    timeout,
  })
}
async function pull(page: Page, ratio = 1) {
  const box = (await page.getByTestId('lift').boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + page.viewportSize()!.height * 0.18 * ratio, { steps: 5 })
  await wait(page, 'phase', 'drag')
  await page.mouse.up()
  await wait(page, 'phase', 'up')
}
const errors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const log: string[] = []
  errors.set(page, log)
  page.on('pageerror', (e) => log.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') log.push(e.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) log.push(r.url())
  })
  await page.goto('/?seed=7')
  await expect(page.locator('meta[name=build-upward]')).toHaveAttribute(
    'content',
    'BU-night-02:' + process.cwd(),
  )
  await wait(page, 'phase', 'idle')
})
test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([])
})
test('轻拉与满拉，未命中保留普通收益', async ({ page }) => {
  const main = page.getByTestId('game')
  await pull(page, 0.25)
  await wait(page, 'phase', 'down')
  expect(Number(await main.getAttribute('data-y'))).toBeLessThan(4)
  await wait(page, 'phase', 'idle')
  const low = Number(await main.getAttribute('data-coins'))
  expect(low).toBeGreaterThan(0)
  await pull(page)
  await wait(page, 'phase', 'down')
  expect(Number(await main.getAttribute('data-height'))).toBeGreaterThan(6)
  await wait(page, 'phase', 'idle')
  expect(Number(await main.getAttribute('data-coins'))).toBeGreaterThan(low)
  await wait(page, 'combo', '0')
})
test('五次命中自动再弹，持续按住不赠送第六次判定', async ({ page }) => {
  await pull(page)
  for (let i = 1; i <= 5; i++) {
    await wait(page, 'qte', 'true')
    const box = (await page.getByTestId('base').boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    if (i < 5) await page.mouse.up()
    await wait(page, 'combo', String(i))
    await wait(page, 'phase', 'up')
  }
  await wait(page, 'phase', 'idle')
  await page.mouse.up()
  await wait(page, 'combo', '0')
  await pull(page)
})
test('HUD 折叠、购买、音量、静音和表现切换不改变施工状态', async ({ page }) => {
  const panel = page.getByRole('button', { name: '全局技能' })
  const buy = page.getByTestId('upgrade-0')
  await panel.click()
  await expect(panel).toHaveAttribute('aria-expanded', 'false')
  await panel.click()
  await expect(panel).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('button', { name: '静音' }).click()
  await page.getByRole('button', { name: '打开声音' }).click()
  const slider = page.getByRole('slider')
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('0.39')
  await slider.blur()
  await pull(page)
  await wait(page, 'phase', 'idle')
  await expect(buy).toBeEnabled()
  await buy.click()
  await expect(page.locator('.skill').first()).toContainText('Lv.2')
  const before = await page.locator('main').getAttribute('data-coins')
  await page.keyboard.press('Shift+f')
  await wait(page, 'mode', 'A')
  await expect(page.locator('main')).toHaveAttribute('data-coins', before!)
})
test('离楼后完成在途结算，二楼独立，技能与余额全局共用', async ({ page }) => {
  await pull(page)
  await page.getByTestId('overview').click()
  await page.getByTestId('site-1').click()
  await wait(page, 'selected', '1')
  await wait(page, 'moving', 'false')
  await wait(page, 'height', '0')
  const price = page.getByTestId('upgrade-0')
  await expect(price).toBeEnabled()
  await price.click()
  await expect(page.locator('.skill').first()).toContainText('Lv.2')
  await page.getByTestId('overview').click()
  await page.getByTestId('site-0').click()
  await wait(page, 'selected', '0')
  await wait(page, 'moving', 'false')
  await wait(page, 'phase', 'idle')
  await wait(page, 'height', '8')
  await wait(page, 'combo', '0')
  await expect(page.locator('.skill').first()).toContainText('Lv.2')
  const stats = await page.evaluate(() => (window as any).__bu.stats())
  expect(stats.visible).toBe(
    stats.pose.originX + (12.8 - 4.2 * 0.85) * stats.pose.floor <= page.viewportSize()!.width ? 2 : 1,
  )
})
test('下降早按后键鼠交替不能重试', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('meta[name=bu-head]')).toHaveAttribute(
    'content',
    (await import('node:child_process')).execSync('git rev-parse HEAD').toString().trim(),
  )
  await wait(page, 'phase', 'idle')
  await pull(page)
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#contact')?.dataset.stage === 'armed')
  await page.keyboard.press('Space')
  await expect(page.locator('#prompt')).toHaveText('过早')
  await page.getByTestId('base').click()
  await page.keyboard.press('Space')
  await wait(page, 'phase', 'idle')
  await wait(page, 'flight', '1')
})
