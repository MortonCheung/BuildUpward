import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
test('R04.05 扭蛋期间仍可发射，揭晓恢复与结算不重领', async ({ browser, browserName, baseURL }) => {
  const dir = process.env.DRUM_FILM
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: dir ? { dir: 'test-results/drum', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await c.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  try {
    await p.goto('/?campaign=1&seed=41&final=1')
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    await p.waitForSelector('main[data-phase=idle]')
    async function launch() {
      await p.keyboard.down('Space')
      await p.waitForSelector('main[data-charge="1"]', { timeout: 3000 })
      await p.keyboard.up('Space')
      await p.waitForSelector('main[data-phase=up]')
    }
    await launch()
    const key = p.getByTestId('prize')
    await p.getByLabel('惊喜概率').click()
    await expect(p.locator('.parcel small')).toContainText('75%')
    await key.click()
    await p.waitForTimeout(760)
    if (dir) await p.screenshot({ path: dir + '/' + browserName + '.jpg' })
    const value = await key.innerText()
    await p.reload()
    await expect(key).toHaveText(value)
    await p.getByLabel('跳过演出').click()
    await p.getByText('召回电梯').click()
    await p.getByText('可手动弹射').waitFor()
    await launch()
    await key.click()
    await expect(key).toContainText('已领取')
    await p.reload()
    await expect(key).toContainText('已领取')
    await key.click()
    await expect(p.locator('.capsule')).toHaveCount(0)
    const log = p.getByLabel('奖励记录')
    await log.focus()
    await p.keyboard.press('Enter')
    await expect(p.getByLabel('本周目奖励')).toContainText('惊喜 +')
    if (dir) await p.screenshot({ path: dir + '/' + browserName + '-history.jpg' })
    await p.keyboard.press('Escape')
    await expect(log).toBeFocused()
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.getByTestId('collection').click()
    await expect(p.locator('.specimen')).toHaveCSS('animation-name', 'none')
    await p.keyboard.press('Escape')
    await expect(p.getByTestId('collection')).toBeFocused()
    expect(errors).toEqual([])
  } finally {
    await c.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
