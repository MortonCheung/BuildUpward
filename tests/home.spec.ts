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
  if (process.env.EVIDENCE) await p.screenshot({ path: 'reports/staged/04/' + name + '.png' })
}
test('04.01 居民区三个构图', async ({ page: p }) => {
  await start(p)
  await shot(p, 'day')
  await p.mouse.move(760, 650)
  for (const delta of [550, -900]) {
    await p.mouse.wheel(0, delta)
    await p.waitForTimeout(450)
    await p.mouse.move(700, 340)
    await p.mouse.down()
    await p.mouse.move(810, 340, { steps: 10 })
    await p.mouse.up()
    expect((await stats(p)).environment[0].id).toBe('home')
    await shot(p, delta > 0 ? 'far' : 'near')
  }
})
test('04.02 空场到封顶', async ({ page: p }) => {
  for (const [q, n] of [
    ['&empty', 'empty'],
    ['', 'start'],
    ['&stress=18', 'half'],
    ['&stress=36&final=1', 'roof'],
  ]) {
    await start(p, q)
    await p.waitForTimeout(240)
    await shot(p, n)
    expect((await stats(p)).pose.floor).toBeGreaterThan(0)
  }
})
async function pull(p: Page) {
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=up]')
}
test('04.03 命中与错过', async ({ browser }) => {
  test.setTimeout(50000)
  const c = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: 'test-results/home', size: { width: 1152, height: 720 } },
  })
  const p = await c.newPage()
  await start(p)
  await pull(p)
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-spring="1"]')
  await shot(p, 'coil')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=idle]')
  for (const [s, t] of [
    ['armed', '过早'],
    ['closing', '过晚'],
  ]) {
    await pull(p)
    await p.waitForFunction((s) => document.querySelector('#contact')?.getAttribute('data-stage') === s, s)
    await p.keyboard.press('Space')
    await expect(p.locator('#prompt')).toHaveText(t)
    await p.waitForSelector('main[data-phase=idle]')
    await p.waitForTimeout(350)
  }
  await pull(p)
  for (let i = 0; i < 2; i++) {
    await p.waitForFunction(() => document.querySelector('main')?.dataset.qte === 'true')
    await p.keyboard.press('Space')
    await p.waitForSelector('main[data-phase=up]')
    await shot(p, 'sweep')
  }
  await start(p, '&quality=low&stress=36&final=1')
  await pull(p)
  await p.waitForSelector('main[data-phase=down]')
  await p.waitForTimeout(450)
  await shot(p, 'pass')
  await p.waitForSelector('main[data-delivered=true]')
  await c.close()
  if (process.env.EVIDENCE) await p.video()!.saveAs('reports/staged/04/action.webm')
})
test('04.04 逐层通电运营召回', async ({ browser }) => {
  const c = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: 'test-results/home', size: { width: 1152, height: 720 } },
  })
  const p = await c.newPage()
  await start(p, '&stress=18&final=1')
  await pull(p)
  await p.waitForSelector('main[data-phase=down]')
  await p.waitForTimeout(300)
  await shot(p, 'lights')
  await p.waitForSelector('main[data-delivered=true]')
  await shot(p, 'finish')
  const balance = () => p.locator('main').getAttribute('data-coins')
  await p.waitForTimeout(1200)
  const n = await balance()
  await expect.poll(balance, { timeout: 9000 }).not.toBe(n)
  await shot(p, 'stop')
  await p.getByText('召回电梯').click()
  await expect(p.getByText('可手动弹射')).toBeVisible({ timeout: 9000 })
  await pull(p)
  await p.waitForSelector('main[data-phase=idle]')
  await expect(p.locator('.status')).toHaveText('运营中')
  await c.close()
  if (process.env.EVIDENCE) await p.video()!.saveAs('reports/staged/04/service.webm')
})
test('04.05 HUD', async ({ page: p }) => {
  await start(p)
  for (const [width, height] of [
    [1440, 900],
    [960, 540],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(350)
    await shot(p, 'hud' + width)
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})
test('05.02 逐帧读取实际光束和运营位置', async ({ page: p, browserName }) => {
  const trace = () =>
    p.evaluate(async () => {
      const { Impulse } = await import('/src/render/impulse.ts' as string)
      const old = Impulse.prototype.step,
        rows: any[] = []
      ;(window as any).capture = rows
      Impulse.prototype.step = function (...args: any[]) {
        const result = old.apply(this, args)
        const { game: g, view: v, id } = args[0],
          b = this.beams[0]
        if (!id)
          rows.push([
            performance.now(),
            g.phase,
            g.launchSource,
            g.flightAge,
            g.y,
            b.visible ? (v.ground - b.y + b.height) / v.floor : 0,
            b.visible ? b.alpha : 0,
            this.longest,
            g.serviceY,
            g.game.coins,
            g.service.trip,
            g.service.from,
            g.service.to,
            g.service.duration,
            g.operationAge,
            g.service.wait,
          ])
        return result
      }
    })
  const rows = () => p.evaluate(() => (window as any).capture as number[][])
  await start(p)
  await trace()
  await pull(p)
  await p.waitForFunction(() => document.querySelector('main')?.dataset.qte === 'true')
  await p.keyboard.press('Space')
  await p.waitForSelector('main[data-phase=idle]')
  const all = await rows()
  const hit = all.filter((r) => String(r[2]) === 'qte' && String(r[1]) === 'up')
  expect(hit.filter((r) => r[6] > 0).length).toBeGreaterThan(2)
  expect(hit.filter((r) => r[6] > 0).every((r) => r[5] >= r[4] - 0.001)).toBe(true)
  expect(hit.some((r) => r[6] === 0 && r[7] > 0)).toBe(true)
  expect(all.some((r) => String(r[1]) === 'down' && r[7] > 0)).toBe(true)
  await start(p, '&stress=18&final=1')
  await trace()
  await pull(p)
  await p.waitForSelector('main[data-delivered=true]')
  await p.waitForFunction(() => (window as any).capture.at(-1)?.[10] >= 2)
  const ops = await rows()
  let stops = 0,
    peak = 0
  for (let i = 1; i < ops.length; i++) {
    const a = ops[i - 1],
      b = ops[i]
    if (b[10] !== a[10]) {
      expect(b[9] - a[9]).toBe(1)
      expect(b[8]).toBe(b[11])
      stops++
    }
    if (a[13] > 0) {
      const dt = b[10] === a[10] ? b[14] - a[14] : a[15] + a[13] - a[14]
      const delta = Math.abs(b[8] - a[8])
      peak = Math.max(peak, delta)
      expect(delta).toBeLessThanOrEqual((Math.abs(a[12] - a[11]) * dt) / (0.76 * a[13]) + 1e-6)
    }
  }
  expect(stops).toBe(2)
  if (process.env.EVIDENCE) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(
      'reports/staged/05/' + browserName + '.json',
      JSON.stringify(
        {
          columns:
            'ms phase source age y beam alpha trailPx service coins trip from to duration elapsed wait',
          peak,
          stops,
          hit,
          ops: ops.filter((r, i) => r[13] || r[10] !== ops[i - 1]?.[10]),
        },
        (_k, v) => (typeof v === 'number' ? +v.toFixed(5) : v),
      ),
    )
  }
})
