import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
test('R03.01 面板价格、缺款、窄屏与实购', async ({ browser, baseURL, browserName }) => {
  const dir = 'reports/revision/R03/' + browserName
  const capture = !!process.env.REV_SHOP
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: capture ? { dir: 'test-results/shop', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await c.newPage()
  const shot = async (name: string) => {
    if (capture) await p.screenshot({ path: dir + '/shop-' + name + '.jpg', quality: 89 })
  }
  try {
    await p.goto('/?seed=41')
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    const button = p.getByTestId('upgrade-0')
    await expect(button).toContainText('下级 33')
    await button.click({ force: true })
    await expect(button).toContainText('还差 4')
    await shot('poor')
    await p.setViewportSize({ width: 390, height: 844 })
    await p.getByRole('button', { name: '全局技能' }).click()
    await p.waitForTimeout(380)
    await expect(button.locator('.detail')).toBeVisible()
    await shot('small')
    await p.keyboard.down('Space')
    await p.waitForTimeout(800)
    await p.keyboard.up('Space')
    await expect(button).toHaveAttribute('aria-disabled', 'false')
    await button.click()
    await expect(button).toContainText('Lv.2')
    await expect(button.locator('.price')).toContainText('33')
    await p.waitForTimeout(350)
    await shot('bought')
  } finally {
    await c.close()
    if (capture) await p.video()!.saveAs(dir + '/shop.webm')
  }
})
