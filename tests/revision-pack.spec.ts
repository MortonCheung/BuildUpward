import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'

test('R04.03 横拉揭晓、键盘翻阅、收起快开与触摸选择', async ({ browser, browserName, baseURL }) => {
  const out = process.env.PACK_FILM
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
    recordVideo: out ? { dir: 'test-results/pack', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await c.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  try {
    await p.goto('/?seed=41&draft=1&final=1')
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    await p.waitForSelector('main[data-phase=idle]')
    await p.keyboard.down('Space')
    await p.waitForSelector('main[data-charge="1"]')
    await p.keyboard.up('Space')
    const seal = p.getByTestId('tear')
    await expect(seal).toBeVisible()
    const box = (await seal.boundingBox())!
    await p.mouse.move(box.x + 8, box.y + 10)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width * 0.8, box.y + 16, { steps: 22 })
    await p.mouse.up()
    const cards = p.locator('.choices button')
    await expect(cards).toHaveCount(3)
    const before = await cards.allTextContents()
    await p.keyboard.press('ArrowDown')
    await expect(cards.nth(1)).toBeFocused()
    await p.waitForTimeout(620)
    if (out) await p.screenshot({ path: out + '/' + browserName + '.jpg' })
    expect((await cards.first().boundingBox())!.x).toBeGreaterThan(1280 * 0.6)
    await p.keyboard.press('Escape')
    await expect(seal).toBeVisible()
    await p.setViewportSize({ width: 390, height: 844 })
    await p.getByText('快开', { exact: true }).tap()
    await expect(cards).toHaveCount(3)
    expect(await cards.allTextContents()).toEqual(before)
    expect(
      await cards.evaluateAll((nodes) =>
        nodes.every((b) => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().left >= 0),
      ),
    ).toBe(true)
    if (out) await p.screenshot({ path: out + '/' + browserName + '-phone.jpg' })
    await cards.nth(2).tap()
    await expect(cards).toHaveCount(0)
    await expect(p.locator('.status')).toHaveText('运营中')
    expect(errors).toEqual([])
  } finally {
    await c.close()
    if (out) await p.video()!.saveAs(out + '/' + browserName + '.webm')
  }
})
