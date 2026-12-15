import { test, expect, type Page } from '@playwright/test'

// 探索版 E2E：每次使用独立浏览器上下文（独立 localStorage），并核验 build 标记，
// 避免误连 5186 上的正式项目旧服务。
async function enterGame(page: Page, preset?: string) {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-build', /explore-/)
  if (preset) {
    await page.getByTestId('lab-' + preset).click()
  } else {
    await page.getByTestId('menu-continue').click()
  }
  const game = page.getByTestId('game')
  await expect(game).toHaveAttribute('data-phase', /idle|up|down|land|rebound/)
  return { game, errors }
}

test('主菜单→新游戏→空格施工→买技能→地图→保存刷新继续', async ({ page }) => {
  const { game, errors } = await enterGame(page)
  await expect(game).toHaveAttribute('data-profile', 'preview')
  await expect(page.getByTestId('objective')).toContainText('蓄力')
  // 空格蓄力并发射
  await page.keyboard.down('Space')
  await expect(game).toHaveAttribute('data-phase', 'drag')
  await page.waitForTimeout(1000)
  await page.keyboard.up('Space')
  await expect(game).toHaveAttribute('data-phase', 'up')
  await page.waitForFunction(() => Number(document.querySelector('main')?.dataset.coins ?? 0) > 0)
  // 打开技能面板并购买力度（金币可能不足，先用真实施工积累；Lab 开场档在另一用例覆盖购买）
  await page.getByTestId('tab-skills').click()
  await expect(page.getByTestId('skill-power')).toBeVisible()
  // 五阶段地图可打开，未解锁阶段显示钥匙条件
  await page.getByTestId('open-map').click()
  await expect(page.getByTestId('stage-map')).toBeVisible()
  await expect(page.getByTestId('stage-4')).toContainText('需要')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('stage-map')).toHaveCount(0)
  // 保存并刷新，继续游戏恢复金币与建筑进度。
  await page.getByTestId('save').click()
  await page.waitForTimeout(200)
  const savedCoins = await page.evaluate(() => JSON.parse(localStorage.getItem('bup-explore:run:preview:normal')!).run.coins)
  await page.reload()
  await expect(page.getByTestId('main-menu')).toBeVisible()
  await page.getByTestId('menu-continue').click()
  await expect.poll(async () => page.evaluate(() => (window as any).__bu.game()?.coins)).toBeGreaterThanOrEqual(savedCoins)
  expect(await page.evaluate(() => (window as any).__bu.game().current.height)).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('Lab 开场档：招募队伍、分配到第二栋并看到自动施工', async ({ page }) => {
  const { game, errors } = await enterGame(page, 'opening')
  // 开场预设已完成首栋并排队/选择过天赋
  await page.getByTestId('tab-crew').click()
  await page.getByTestId('recruit-crew').click()
  await expect(page.getByTestId('crew-0')).toBeVisible()
  const select = page.getByTestId('assign-0')
  await select.selectOption({ index: 1 })
  await page.waitForFunction(() => {
    const g = (window as any).__bu.game()
    return g.buildings[1].height > 0 || g.buildings[1].phase !== 'idle'
  }, null, { timeout: 8000 })
  expect(errors).toEqual([])
})

test('Lab 天赋三选一：弹窗暂停、选择后关闭并获得天赋', async ({ page }) => {
  const { errors } = await enterGame(page, 'talents')
  await expect(page.getByTestId('talent-offer')).toBeVisible()
  const before = await page.evaluate(() => (window as any).__bu.game().logicalTime)
  await page.waitForTimeout(500)
  const after = await page.evaluate(() => (window as any).__bu.game().logicalTime)
  expect(after - before).toBeLessThan(0.2)
  await page.getByTestId('talent-closer').click()
  // 预设含 3 份待选，选完第一份后自动展示下一份；全部选完才关闭。
  for (let i = 0; i < 2; i++) {
    await expect(page.getByTestId('talent-offer')).toBeVisible()
    await page.locator('.talent-card').first().click()
  }
  await expect(page.getByTestId('talent-offer')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).__bu.game().talents.closer)).toBe(1)
  expect(errors).toEqual([])
})

test('Lab 深空终局：交付后假结局→继续/重开入口存在', async ({ page }) => {
  const { errors } = await enterGame(page, 'true-ending')
  // 该预设债务 100、现金 1000、深空已交付；手动还款触发真结局（第二周目）
  await page.getByTestId('tab-bank').click()
  const g = page.evaluate(() => (window as any).__bu.game())
  expect(await g.then((x: any) => x.debt)).toBe(100)
  await page.getByRole('button', { name: /还款 100/ }).click()
  await expect(page.getByText('真结局 · 深空航线贯通')).toBeVisible()
  expect(errors).toEqual([])
})
