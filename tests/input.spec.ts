import { test, expect } from '@playwright/test'
test('离开轿厢、超限保持、失焦与 resize、缩放后命中、静态复用', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/')
  await expect(page.locator('meta[name=build-upward]')).toHaveAttribute(
    'content',
    'BU-night-02:' + process.cwd(),
  )
  const lift = page.getByTestId('lift'),
    game = page.getByTestId('game')
  await expect(game).toHaveAttribute('data-phase', 'idle')
  const stats = () => page.evaluate(() => (window as any).__bu.stats())
  for (const [w, h] of [
    [1440, 900],
    [960, 600],
    [720, 450],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await expect
      .poll(async () =>
        Math.abs(
          (await lift.evaluate((e) => e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2)) -
            w * 0.5275,
        ),
      )
      .toBeLessThan(1)
    const box = (await lift.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(10, h - 2, { steps: 6 })
    await expect(game).toHaveAttribute('data-charge', '1')
    await page.mouse.move(w + 40, h + 200)
    await expect(game).toHaveAttribute('data-charge', '1')
    expect(await page.evaluate(() => [window.scrollY, window.getSelection()?.toString()])).toEqual([0, ''])
    if (w === 1440) await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    if (w === 960) await page.setViewportSize({ width: w - 10, height: h - 30 })
    if (w > 720) await expect(game).toHaveAttribute('data-phase', 'idle')
    const before = await stats()
    await page.mouse.up()
    if (w === 720) {
      await expect(game).toHaveAttribute('data-phase', 'up')
      await expect(game).toHaveAttribute('data-phase', 'idle')
      const after = await stats()
      expect(after.staticBuilds - before.staticBuilds).toBe(after.visible - before.visible)
      expect(after.hud - before.hud).toBeLessThan(30)
      expect(after.ranges).toBeLessThanOrEqual(4 * after.visible)
    }
  }
  expect(errors).toEqual([])
})

test('空格与指针互斥，重复键和失焦安全，滚轮反向与复位', async ({ page }) => {
  await page.goto('/?seed=41')
  await expect(page.locator('meta[name=build-upward]')).toHaveAttribute(
    'content',
    'BU-night-02:' + process.cwd(),
  )
  const game = page.getByTestId('game')
  await expect(game).toHaveAttribute('data-phase', 'idle')
  const scale = async () => Number(await game.getAttribute('data-scale'))
  const base = await scale()
  await page.mouse.move(630, 380)
  await page.mouse.wheel(0, 320)
  await expect.poll(scale).toBeLessThan(base)
  // Wheel dispatch can arrive several animation frames after Playwright requests it.
  // Compare against the pose at actual dispatch, not the earlier polling sample.
  await page.evaluate(() => {
    window.addEventListener(
      'wheel',
      () => {
        const node = document.querySelector('main')!
        node.dataset.turnScale = node.dataset.scale
      },
      { once: true, capture: true },
    )
  })
  await page.mouse.wheel(0, -100)
  await expect(game).toHaveAttribute('data-turn-scale', /.+/)
  const atTurn = Number(await game.getAttribute('data-turn-scale'))
  await expect.poll(scale).toBeGreaterThan(atTurn)
  await page.keyboard.press('r')
  await expect.poll(async () => Math.abs((await scale()) - base)).toBeLessThan(0.1)
  await page.keyboard.down('Space')
  await page.keyboard.down('Space')
  await expect(game).toHaveAttribute('data-charge', '1')
  await page.mouse.click(600, 400)
  await expect(game).toHaveAttribute('data-phase', 'drag')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.keyboard.up('Space')
  await expect(game).toHaveAttribute('data-phase', 'idle')
  await expect(game).toHaveAttribute('data-flight', '0')
  await page.keyboard.down('Space')
  await expect(game).toHaveAttribute('data-charge', '1')
  await page.keyboard.up('Space')
  await page.waitForFunction(() => document.querySelector('main')?.dataset.qte === 'true')
  await page.keyboard.press('Space')
  await expect(game).toHaveAttribute('data-flight', '2')
  await expect(game).toHaveAttribute('data-combo', '1')
})

test('静止十秒地面与城市采样稳定，远景接触框独立于点击区', async ({ page }) => {
  test.setTimeout(45000)
  for (const h of [9, 32, 48]) {
    await page.goto('/?stress=' + h)
    await expect(page.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    const game = page.getByTestId('game')
    await expect(game).toHaveAttribute('data-phase', 'idle')
    const anchor = () =>
      page.evaluate(() => {
        const { groundOrigin, groundPeriod, cityOffset } = (window as any).__bu.stats()
        return [groundOrigin, groundPeriod, cityOffset]
      })
    if (h === 9) {
      const initial = await anchor()
      await page.waitForTimeout(10000)
      expect(await anchor()).toEqual(initial)
    }
    const rect = await page
      .locator('#contact')
      .evaluate((e) => [
        parseFloat((e as HTMLElement).style.width),
        parseFloat((e as HTMLElement).style.height),
      ])
    const target = await page.getByTestId('base').boundingBox()
    expect(rect[1]).toBeLessThan(Number(await game.getAttribute('data-scale')) * 1.4)
    expect(target!.height).toBeGreaterThan(rect[1])
    expect(target!.height).toBeGreaterThanOrEqual(52)
  }
})
test('真实交付后天赋选择一次，恢复运营', async ({ page }) => {
  await page.goto('/?stress=36&final=1&draft=1&seed=17')
  await expect(page.locator('meta[name=build-upward]')).toHaveAttribute(
    'content',
    'BU-night-02:' + process.cwd(),
  )
  const game = page.getByTestId('game')
  await expect(game).toHaveAttribute('data-phase', 'idle')
  await page.keyboard.down('Space')
  await expect(game).toHaveAttribute('data-charge', '1')
  await page.keyboard.up('Space')
  await expect(game).toHaveAttribute('data-delivered', 'true')
  await page.getByTestId('tear').click()
  await expect(page.locator('.choices button')).toHaveCount(3)
  await page.getByTestId('choice-momentum').click()
  await expect(page.locator('.choices button')).toHaveCount(0)
  await expect(page.locator('.status')).toHaveText('运营中')
})

test('两栋住宅实际通电后进入商务区，后台趟跨区完成', async ({ page }) => {
  await page.goto('/?districts=2&final=pair&seed=41&speed=10')
  await expect(page.locator('meta[name=build-upward]')).toHaveAttribute(
    'content',
    'BU-night-02:' + process.cwd(),
  )
  const main = page.getByTestId('game'),
    district = page.getByTestId('district')
  const click = (k: string) => page.getByTestId(k).click()
  await expect(district).toBeDisabled()
  await click('crew')
  await click('overview')
  await click('site-1')
  await expect(main).toHaveAttribute('data-selected', '1')
  await page.keyboard.down('Space')
  await expect(main).toHaveAttribute('data-charge', '1')
  await page.keyboard.up('Space')
  await expect(district).toBeEnabled({ timeout: 8000 })
  await district.click()
  await expect(main).toHaveAttribute('data-selected', '2')
  await click('overview')
  await click('site-3')
  await expect(main).toHaveAttribute('data-selected', '3')
  await click('crew')
  await expect(main).toHaveAttribute('data-phase', 'up')
  // Limit this check to one flight. A second dispatch can now beat the return camera.
  await click('crew')
  await expect(main).toHaveAttribute('data-auto', 'false')
  await expect(main).toHaveAttribute('data-flight', '1')
  await district.click()
  await expect(main).toHaveAttribute('data-delivered', 'true')
  await district.click()
  await click('overview')
  await expect(page.getByTestId('site-3')).toContainText('10 / 64')
})
