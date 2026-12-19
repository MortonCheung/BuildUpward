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
const stats = (p: Page) => p.evaluate(() => (window as any).__bu.stats())
async function shot(p: Page, name: string) {
  if (process.env.EVIDENCE) await p.screenshot({ path: 'reports/staged/02/' + name + '.png' })
}
test('02.01 区域随自由观察往返', async ({ page: p }) => {
  await start(p)
  expect((await stats(p)).environment).toEqual([{ id: 'home', weight: 1 }])
  await shot(p, 'home')
  await p.mouse.move(755, 680)
  await p.mouse.wheel(0, 700)
  await p.waitForTimeout(350)
  const s = await stats(p)
  const dx = s.pose.floor * 26
  for (const dir of [1, -1]) {
    const x = 720 + (dx * dir) / 2
    await p.mouse.move(x, 330)
    await p.mouse.down()
    await p.mouse.move(x - dx * dir, 330, { steps: 15 })
    await p.mouse.up()
    await p.waitForTimeout(150)
    expect((await stats(p)).environment[0].id).toBe(dir === 1 ? 'city' : 'home')
    await expect(p.locator('main')).toHaveAttribute('data-selected', '0')
  }
})
test('02.02 视差与静止预算', async ({ browser, browserName }) => {
  const c = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: 'test-results/movie' },
  })
  const p = await c.newPage()
  await start(p)
  const a = await stats(p)
  await p.mouse.move(410, 320)
  await p.mouse.down()
  await p.mouse.move(580, 385, { steps: 24 })
  await p.mouse.up()
  await p.waitForTimeout(180)
  const b = await stats(p)
  expect(b.cityOffset - a.cityOffset).toBeCloseTo(170 * 0.15)
  expect(b.groundOrigin - a.groundOrigin).toBeCloseTo(170)
  await p.mouse.wheel(0, 480)
  await p.waitForTimeout(400)
  await p.mouse.wheel(0, -260)
  await p.waitForTimeout(400)
  await p.keyboard.press('r')
  await p.waitForTimeout(750)
  const d = await stats(p)
  await p.waitForTimeout(1000)
  const e = await stats(p)
  expect(e.pose).toEqual(a.pose)
  expect(e.texturePixels).toBe(a.texturePixels)
  console.log('budget', e.texturePixels, e.objects, e.renders - d.renders)
  await c.close()
  if (process.env.EVIDENCE && browserName === 'chromium')
    await p.video()!.saveAs('reports/staged/02/parallax.webm')
})
test('02.04 资源替换不改变命中与运动', async ({ page: p }) => {
  const runs = []
  for (const skin of ['quarry', 'graphite']) {
    await start(p, '&skin=' + skin)
    const path = '/src/render/catalog.ts'
    const names = await p.evaluate(async (path) => Object.keys((await import(path)).assets), path)
    expect(names).toContain('home.cloud')
    await p.waitForTimeout(400)
    await shot(p, skin)
    const box = await p.getByTestId('lift').boundingBox()
    await p.keyboard.down('Space')
    await p.waitForSelector('main[data-charge="1"]')
    await p.keyboard.up('Space')
    await p.waitForSelector('main[data-phase=idle]')
    runs.push([box, await p.locator('main').getAttribute('data-coins')])
  }
  expect(runs[0]).toEqual(runs[1])
})
test('R02.01 居民区到珠峰、世界与返程', async ({ browser, browserName, baseURL }) => {
  const dir = (process.env.VISUAL_DIR ?? 'reports/revision/R02') + '/' + browserName
  const capture = !!process.env.REV_PEAK
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    recordVideo: capture ? { dir: 'test-results/peak', size: { width: 960, height: 600 } } : undefined,
  })
  const p = await context.newPage()
  async function frame(id: number, name: string) {
    await expect(p.locator('main')).toHaveAttribute('data-selected', String(id))
    await expect(p.locator('main')).toHaveAttribute('data-moving', 'false')
    await p.waitForTimeout(180)
    if (capture) await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 87 })
  }
  try {
    await start(p, '&lab=1&stage=5')
    await p.getByTestId('focus-0').click()
    await frame(0, 'home')
    await p.getByTestId('focus-4').click()
    await frame(4, 'peak')
    const pose = (await stats(p)).pose
    expect(pose.originX - 112 * pose.floor).toBeCloseTo(1440 * 0.5275, 1)
    await p.getByTestId('world').click()
    await expect(p.locator('.map-site')).toHaveCount(10)
    await frame(4, 'map')
    await p.locator('.map-site').nth(4).click()
    await frame(4, 'revisit')
    for (const [width, height] of [
      [1024, 600],
      [390, 844],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height })
      await frame(4, 'peak-' + width)
      const t = (await stats(p)).pose
      expect(t.originX - 112 * t.floor).toBeCloseTo(width * 0.5275, 1)
    }
    await p.getByTestId('focus-0').click()
    await frame(0, 'return')
  } finally {
    await context.close()
    if (capture) await p.video()!.saveAs(dir + '/peak.webm')
  }
})

test('R02.02 双指缩放保持质心，结束不误选建筑', async ({ page: p, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP 多指注入')
  await start(p)
  const before = (await stats(p)).pose
  const touch = await p.context().newCDPSession(p)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', xs: number[]) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: xs.map((x, i) => ({ x, y: 320, id: i + 1 })),
    })
  await send('touchStart', [410])
  await send('touchStart', [410, 510])
  for (let i = 1; i <= 5; i++) await send('touchMove', [410 - i * 4, 510 + i * 4])
  await send('touchEnd', [])
  await expect.poll(async () => (await stats(p)).pose.floor / before.floor).toBeCloseTo(1.4, 2)
  const after = (await stats(p)).pose
  const x = after.originX + ((460 - before.originX) * after.floor) / before.floor
  const y = after.ground + ((320 - before.ground) * after.floor) / before.floor
  expect(Math.hypot(x - 460, y - 320)).toBeLessThan(2)
  await p.waitForTimeout(200)
  expect((await stats(p)).pose).toEqual(after)
  await expect(p.locator('main')).toHaveAttribute('data-flight', '0')
  await touch.detach()
})

test('R02.03 高 DPR 地图目标命中与区域复位', async ({ browser, browserName, baseURL }) => {
  const dir = (process.env.VISUAL_DIR ?? 'reports/revision/R02') + '/' + browserName
  const capture = !!process.env.REV_SAFE
  const ctx = await browser.newContext({
    baseURL,
    deviceScaleFactor: 2,
    viewport: { width: 390, height: 844 },
    recordVideo: capture ? { dir: 'test-results/safe', size: { width: 900, height: 600 } } : undefined,
  })
  const p = await ctx.newPage()
  const settle = async () => {
    await p.waitForTimeout(100)
    await expect(p.locator('main')).toHaveAttribute('data-moving', 'false')
    await p.waitForTimeout(180)
  }
  const shot = async (name: string) => {
    if (capture) await p.screenshot({ path: dir + '/safe-' + name + '.jpg', scale: 'css', quality: 85 })
  }
  try {
    await start(p, '&lab=1&stage=5')
    await p.getByTestId('world').click()
    await settle()
    for (const [width, height] of [
      [390, 844],
      [960, 540],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height })
      await settle()
      await shot(String(width))
      const hits = await p.locator('.map-site').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        }),
      )
      expect(hits).toEqual(Array(10).fill(true))
    }
    await p.setViewportSize({ width: 390, height: 844 })
    await settle()
    await p.locator('.map-site').nth(4).click()
    await settle()
    await shot('mountain')
    await p.getByTestId('overview').click()
    await settle()
    await shot('district')
    const pose = (await stats(p)).pose
    await p.keyboard.down('ArrowRight')
    await p.waitForTimeout(160)
    await p.keyboard.up('ArrowRight')
    expect((await stats(p)).pose.originX).not.toEqual(pose.originX)
    await p.keyboard.press('0')
    await settle()
    expect((await stats(p)).pose).toEqual(pose)
    await p.getByTestId('site-4').click({ timeout: 3000 })
    await expect(p.locator('main')).toHaveAttribute('data-selected', '4')
  } finally {
    await ctx.close()
    if (capture) await p.video()!.saveAs(dir + '/safe.webm')
  }
})

test('R02.04 五区视差上下反向与缩放', async ({ browser, browserName, baseURL }) => {
  const dir = (process.env.VISUAL_DIR ?? 'reports/revision/R02') + '/' + browserName
  const record = !!process.env.REV_LAYERS
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: record ? { dir: 'test-results/layers', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await ctx.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  try {
    await start(p, '&lab=1&stage=5')
    for (const id of [5, 4, 0, 2, 6]) {
      await p.getByTestId('focus-' + id).click()
      await expect(p.locator('main')).toHaveAttribute('data-selected', String(id))
      await p.waitForTimeout(650)
      const a = await stats(p)
      await p.mouse.move(460, 320)
      await p.mouse.down()
      await p.mouse.move(560, 420, { steps: 7 })
      await p.mouse.up()
      await p.waitForTimeout(90)
      const b = await stats(p)
      expect(b.groundOrigin - a.groundOrigin).toBeCloseTo(100, 0)
      expect(b.cityOffset - a.cityOffset).toBeCloseTo(15, 0)
      const same = b.offsets.find((t: { id: string }) => t.id === a.offsets[0].id)
      expect(same.mid - a.offsets[0].mid).toBeCloseTo(45, 0)
      expect(same.far - a.offsets[0].far).toBeCloseTo(15, 0)
      if (record) await p.screenshot({ path: dir + '/layer-' + id + '.jpg', quality: 84 })
      await p.mouse.down()
      await p.mouse.move(460, 320, { steps: 7 })
      await p.mouse.up()
      await p.mouse.wheel(0, 620)
      await p.waitForTimeout(210)
      await p.mouse.wheel(0, -620)
      await p.waitForTimeout(210)
    }
    expect(errors).toEqual([])
  } finally {
    await ctx.close()
    if (record) await p.video()!.saveAs(dir + '/layers.webm')
  }
})

test('R02.05 慢拖与快速导航双向混合', async ({ browser, browserName, baseURL }) => {
  const dir = (process.env.VISUAL_DIR ?? 'reports/revision/R02') + '/' + browserName
  const capture = !!process.env.REV_BLEND
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: capture ? { dir: 'test-results/blend', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await ctx.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  try {
    await start(p, '&lab=1&stage=5')
    await p.getByTestId('focus-0').click()
    await p.waitForTimeout(750)
    await p.evaluate(() => {
      const a: number[][] = []
      const ids = ['moon', 'peak', 'home', 'city', 'deep']
      const sample = (t: number) => {
        const s = (window as any).__bu.stats()
        const weights = ids.map((id) => s.environment.find((r: { id: string }) => r.id === id)?.weight ?? 0)
        a.push([t, ...weights])
        ;(window as any).nextSample = requestAnimationFrame(sample)
      }
      ;(window as any).weights = a
      requestAnimationFrame(sample)
    })
    const dx = (await stats(p)).pose.floor * 26
    await p.mouse.move(510, 320)
    await p.mouse.down()
    for (const f of [1, 0.72, 0.85, 0]) await p.mouse.move(510 - f * dx, 320, { steps: 28 })
    await p.mouse.up()
    for (const id of [5, 6, 5, 0]) {
      await p.getByTestId('focus-' + id).click()
      await p.waitForTimeout(880)
      expect((await stats(p)).environment).toEqual([
        { id: ({ 0: 'home', 5: 'moon', 6: 'deep' } as Record<number, string>)[id], weight: 1 },
      ])
    }
    const rows: number[][] = await p.evaluate(() => {
      cancelAnimationFrame((window as any).nextSample)
      return (window as any).weights
    })
    let previous = 2
    const seen = new Set<number>()
    for (const [, ...weights] of rows) {
      expect(weights.reduce((s, w) => s + w, 0)).toBeCloseTo(1)
      const u = weights.reduce((s, w, i) => s + w * i, 0)
      expect(Math.abs(u - previous)).toBeLessThan(0.182)
      previous = u
      weights.forEach((w, i) => {
        if (w > 0) {
          seen.add(i)
          expect(Math.abs(i - u)).toBeLessThan(1)
        }
      })
    }
    expect(seen.size).toBe(5)
    expect(errors).toEqual([])
    if (capture) {
      const fs = await import('node:fs')
      fs.writeFileSync(
        dir + '/blend.csv',
        'ms,moon,peak,home,city,deep\n' +
          rows.map((row) => row.map((n) => n.toFixed(5)).join(',')).join('\n') +
          '\n',
      )
      await p.screenshot({ path: dir + '/blend.jpg', quality: 84 })
    }
  } finally {
    await ctx.close()
    if (capture) await p.video()!.saveAs(dir + '/blend.webm')
  }
})

test('R08.02 双向输入与二十次真实施工', async ({ browser, browserName, baseURL }) => {
  const root = process.env.VISUAL_DIR
  test.skip(!root, '专项录像')
  test.setTimeout(150000)
  const dir = root + '/' + browserName
  const ctx = await browser.newContext({
    baseURL, hasTouch: true, viewport: { width: 1280, height: 720 },
    recordVideo: { dir: 'test-results/audit', size: { width: 960, height: 540 } },
  })
  const p = await ctx.newPage()
  const errors: string[] = []
  p.on('pageerror', e => errors.push(e.message))
  p.setDefaultTimeout(7000)
  try {
    await start(p, '&campaign=1&empty=1')
    for (let i = 1; i <= 20; i++) {
      await p.keyboard.down('Space')
      await p.waitForSelector('main[data-charge="1"]')
      await p.keyboard.up('Space')
      await p.waitForSelector('main[data-phase=up]')
      await p.waitForSelector('main[data-phase=idle]')
      const count = await p.evaluate(() => {
        window.dispatchEvent(new Event('pagehide'))
        const save = JSON.parse(localStorage.getItem('bu-lab:' + location.search)!)
        return save.sites[0].topK.filter((h: number) => h >= 1).length
      })
      expect(count).toBe(i)
      if (i === 1 || i % 5 === 0) await p.screenshot({ path: dir + '/unit-' + i + '.jpg' })
    }
    for (const key of ['ArrowRight', 'ArrowLeft']) {
      const before = (await stats(p)).pose.originX
      await p.keyboard.down(key)
      await p.waitForTimeout(340)
      await p.keyboard.up(key)
      await p.waitForTimeout(420)
      expect(((await stats(p)).pose.originX - before) * (key === 'ArrowRight' ? -1 : 1)).toBeGreaterThan(10)
    }
    if (browserName === 'chromium') {
      const cdp = await ctx.newCDPSession(p)
      for (const sign of [1, -1]) {
        const x = (await stats(p)).pose.originX
        for (let i = 0; i <= 12; i++)
          await cdp.send('Input.dispatchTouchEvent', {
            type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x: 420 + sign * i * 8, y: 320, id: 1 }],
          })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await p.waitForTimeout(200)
        expect(((await stats(p)).pose.originX - x) * sign).toBeGreaterThan(60)
      }
      await cdp.detach()
    }
    expect(errors).toEqual([])
  } finally {
    await ctx.close()
    await p.video()!.saveAs(dir + '/work-input.webm')
  }
})
