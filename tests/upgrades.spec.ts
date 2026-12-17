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

test('R03.02 收益与运营购买、存档恢复和对照开关', async ({ browser, baseURL, browserName }) => {
  const record = !!process.env.REV_SHOP
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    recordVideo: record ? { dir: 'test-results/extra', size: { width: 1152, height: 720 } } : undefined,
  })
  const p = await ctx.newPage()
  try {
    const url = '/?lab=1&stage=4&seed=41&coins=5000&campaign=1'
    await p.goto(url)
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    const group = (name: string) => p.locator('.skill-groups').getByText(name, { exact: true })
    for (const [name, ids] of [
      ['收益', [3, 4, 5]],
      ['运营', [6, 7]],
    ] as const) {
      await group(name).click()
      for (const id of ids) {
        const b = p.getByTestId('upgrade-' + id)
        await b.click()
        await expect(b).toContainText('Lv.2')
      }
      if (process.env.REV_SHOP)
        await p.screenshot({ path: 'reports/revision/R03/' + browserName + '/extra-' + ids[0] + '.jpg' })
    }
    await p.reload()
    await group('收益').click()
    await expect(p.getByTestId('upgrade-3')).toContainText('Lv.2')
    await p.goto(url + '&extraSkills=0')
    await expect(p.getByTestId('upgrade-0')).toBeVisible()
    await expect(group('收益')).toHaveCount(0)
  } finally {
    await ctx.close()
    if (record) await p.video()!.saveAs('reports/revision/R03/' + browserName + '/extra.webm')
  }
})

test('R03.03 实验统计区分施工与通行，列出购买力', async ({ browser, baseURL, browserName }) => {
  const capture = !!process.env.REV_METER
  const dir = 'reports/revision/R03/' + browserName
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    recordVideo: capture ? { dir: 'test-results/meter', size: { width: 960, height: 600 } } : undefined,
  })
  const p = await ctx.newPage()
  try {
    await p.goto('/?lab=1&seed=41&coins=0')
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
    await p.waitForTimeout(750)
    await p.keyboard.up('Space')
    await p.waitForTimeout(2500)
    await p.getByText('实验', { exact: true }).click()
    await p.getByText('本页收益分析', { exact: false }).click()
    const info = p.locator('dialog pre')
    await expect(info).toContainText(/施工 [1-9]\d* · 通行 \d+ · 可买 [1-9]/)
    await expect(info).toContainText('基础计件 38 金')
    await info.scrollIntoViewIfNeeded()
    if (capture) await p.screenshot({ path: dir + '/meter.jpg', quality: 87 })
  } finally {
    await ctx.close()
    if (capture) await p.video()!.saveAs(dir + '/meter.webm')
  }
})

test('R03.04 双队接班、支援与投资保护', async ({ browser, baseURL, browserName }) => {
  const record = !!process.env.REV_CREW
  const dir = 'reports/revision/R03/' + browserName
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    recordVideo: record ? { dir: 'test-results/crew', size: { width: 960, height: 600 } } : undefined,
  })
  const p = await c.newPage()
  const open = async (n: number) => {
    await p.goto('/?lab=1&seed=41&stage=' + n)
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    await p.locator('.dispatch-control summary').click()
  }
  try {
    await open(2)
    await p.getByLabel('1队接班区域').selectOption('1')
    await p.getByTestId('policy').click()
    await expect(p.locator('main')).toHaveAttribute('data-auto', 'true')
    await p.getByTestId('focus-3').click()
    await p.getByTestId('team').click()
    await p.getByTestId('crew').click()
    await expect(p.locator('.dispatch-control summary')).toContainText('2/2')
    await p.waitForTimeout(1000)
    if (record) await p.screenshot({ path: dir + '/parallel.jpg' })
    await open(5)
    await p.getByText('自动突破 · 开').click()
    await p.getByText('停站支援 · 关').click()
    await p.getByTestId('crew').click()
    await p.getByText('自动投资 · 关闭').click()
    await p.getByText('预留到期债务').click()
    await expect(p.getByText('预留全部债务')).toBeVisible()
    await expect(p.locator('.dispatch-control')).toContainText(/已用 [1-9]/, { timeout: 10000 })
    const summary = p.locator('.dispatch-control small').last()
    expect(await summary.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    if (record) await p.screenshot({ path: dir + '/support.jpg' })
    await p.getByText('停站支援 · 开').click()
    await expect(p.getByText('停站支援 · 关')).toBeVisible()
  } finally {
    await c.close()
    if (record) await p.video()!.saveAs(dir + '/crew.webm')
  }
})

test('R03.05 预设对照和正式存档隔离', async ({ browser, baseURL, browserName }) => {
  const record = !!process.env.REV_PRESET
  const dir = 'reports/revision/R03/' + browserName
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 760 },
    recordVideo: record ? { dir: 'test-results/lab', size: { width: 960, height: 570 } } : undefined,
  })
  const p = await c.newPage()
  try {
    await p.goto('/?lab=1&seed=41')
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    await p.evaluate(() => localStorage.setItem('bu-main', 'sentinel'))
    await p.getByText('实验', { exact: true }).click()
    await p.getByText('收益满级', { exact: true }).click()
    await p.locator('.skill-groups').getByText('收益').click()
    await expect(p.getByTestId('upgrade-3')).toContainText('已满')
    await p.getByText('实验', { exact: true }).click()
    await p.getByLabel('基础计件等级').fill('2')
    await p.getByLabel('金币', { exact: true }).fill('2000')
    await p.getByText('应用', { exact: true }).click()
    await p.locator('.skill-groups').getByText('收益').click()
    await p.getByTestId('upgrade-3').click()
    await expect(p.getByTestId('upgrade-3')).toContainText('Lv.3')
    await p.getByText('实验', { exact: true }).click()
    await p.locator('dialog details summary').click()
    const info = p.locator('dialog pre')
    await expect(info).toContainText('K=20 · 5 区 · 本页购买 1 次，花费 80 金')
    await info.scrollIntoViewIfNeeded()
    expect(await p.evaluate(() => localStorage.getItem('bu-main'))).toBe('sentinel')
    if (record) await p.screenshot({ path: dir + '/presets.jpg', quality: 88 })
  } finally {
    await c.close()
    if (record) await p.video()!.saveAs(dir + '/presets.webm')
  }
})
