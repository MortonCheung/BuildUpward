import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
test('R04.04 开盒、卡片与模型、拖动、关闭与收藏恢复', async ({ browser, browserName, baseURL }) => {
  const dir = process.env.SHELF_FILM
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: dir ? { dir: 'test-results/shelf', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await c.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  try {
    await p.goto('/?campaign=1&seed=41&final=1&draft=1')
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
    const key = p.getByTestId('collection')
    await expect(key).toHaveText('开遗物盒')
    await key.click()
    const svg = p.locator('.specimen svg')
    await expect(svg).toBeVisible()
    await p.waitForTimeout(900)
    if (dir) await p.screenshot({ path: dir + '/' + browserName + '.jpg' })
    await p.getByText('查看模型').click()
    await p.waitForTimeout(480)
    const box = (await svg.boundingBox())!
    const before = await svg.innerHTML()
    await p.mouse.move(box.x + box.width * 0.28, box.y + box.height / 2)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width * 0.86, box.y + box.height / 2, { steps: 40 })
    await p.mouse.up()
    expect(await svg.innerHTML()).not.toEqual(before)
    if (dir) await p.screenshot({ path: dir + '/' + browserName + '-model.jpg' })
    await p.getByText('查看卡片').click()
    await p.getByLabel('关闭图鉴').click()
    await expect(svg).toHaveCount(0)
    await p.reload()
    await expect(key).toHaveText('图鉴 1/3')
    await p.setViewportSize({ width: 390, height: 844 })
    await key.click()
    await expect(p.locator('.crate')).toHaveCount(0)
    await expect(svg).toBeVisible()
    await p.keyboard.press('Escape')
    await expect(svg).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    await c.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
