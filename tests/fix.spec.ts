import { test, expect, type Page } from '@playwright/test'
import { execSync } from 'node:child_process'
async function openGame(p: Page, q = '') {
  await p.goto('/?seed=41&' + q)
  await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
    'content',
    'BU-night-02:' + process.cwd(),
  )
  await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
    'content',
    execSync('git rev-parse HEAD').toString().trim(),
  )
  await p.waitForSelector('main[data-phase=idle]')
}
async function launch(p: Page) {
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=up]')
}
test('双尺度实录', async ({ browser, browserName }) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 760 },
    recordVideo: { dir: 'test-results/movie', size: { width: 1280, height: 760 } },
  })
  const p = await context.newPage()
  for (const q of ['', 'stress=48', 'stress=48&speed=10']) {
    await openGame(p, q)
    await launch(p)
    await p.waitForSelector('main[data-phase=idle]')
  }
  await context.close()
  if (browserName === 'chromium' && process.env.BU_RECORD === '1')
    await p.video()!.saveAs('reports/fix/motion.webm')
})
test('镜头实录', async ({ browser, browserName }) => {
  const c = await browser.newContext({ recordVideo: { dir: 'test-results/movie' } })
  const p = await c.newPage()
  await openGame(p)
  for (const width of [1280, 960]) {
    await p.setViewportSize({ width, height: 720 })
    await p.mouse.move(width / 2, 360)
    for (const delta of [240, 180, -100, -200]) {
      await p.mouse.wheel(0, delta)
      await p.waitForTimeout(90)
    }
    await p.keyboard.press('r')
    await p.getByTestId('overview').click()
    await p.getByTestId(width === 1280 ? 'site-1' : 'site-0').click()
    await p.waitForTimeout(550)
    await launch(p)
    await p.waitForFunction(() => document.querySelector('main')?.dataset.qte === 'true')
    await p.keyboard.press('Space')
    await p.waitForSelector('main[data-combo="1"]')
    await p.waitForSelector('main[data-phase=idle]')
  }
  await c.close()
  if (browserName === 'chromium' && process.env.BU_RECORD === '1')
    await p.video()!.saveAs('reports/fix/camera.webm')
})
test('空中预约接管', async ({ page: p }) => {
  await openGame(p, 'crew=locked')
  await expect(p.getByTestId('crew')).toBeDisabled()
  await openGame(p)
  await launch(p)
  await p.getByTestId('crew').click()
  await expect(p.locator('.status')).toContainText('已预约')
  await p.waitForSelector('main[data-flight="2"][data-auto=true]')
})
test('双楼按下捕获与键盘锁', async ({ page: p }) => {
  await openGame(p, 'multi=1')
  await p.getByTestId('overview').click()
  await p.waitForTimeout(650)
  await p.keyboard.press('k')
  const b = p.locator('[data-site="1"]')
  const box = (await b.boundingBox())!
  await p.mouse.move(box.x + 24, box.y + 24)
  await p.mouse.down()
  await p.mouse.move(50, 850)
  await p.mouse.up()
  await expect(b).toHaveAttribute('data-phase', 'up')
  await expect(p.locator('#root')).toHaveAttribute('data-keyboard', '0')
  await launch(p)
  await p.keyboard.press('k')
  await expect(p.locator('#root')).toHaveAttribute('data-keyboard', '1')
})
test('局部喷发实录', async ({ browser, browserName }) => {
  const c = await browser.newContext({
    recordVideo: { dir: 'test-results/movie', size: { width: 1280, height: 720 } },
  })
  const p = await c.newPage()
  const peaks = []
  for (const work of [1, 2, 3]) {
    await openGame(p, 'work=' + work)
    await launch(p)
    await p.waitForSelector('main[data-phase=idle]')
    peaks.push(await p.evaluate(() => (window as any).__bu.stats().peakParticles))
  }
  expect(peaks[1]).toBeGreaterThan(peaks[0])
  expect(peaks[2]).toBeGreaterThan(peaks[1])
  await openGame(p, 'stress=36&final=1&skin=graphite')
  await launch(p)
  await p.waitForSelector('main[data-delivered=true]')
  await p.waitForSelector('main[data-service=true]')
  await p.waitForTimeout(3700)
  await c.close()
  if (browserName === 'chromium' && process.env.BU_RECORD === '1')
    await p.video()!.saveAs('reports/fix/coins.webm')
})
test('离线实际事件混音测量', async ({ page: p, browserName }) => {
  await openGame(p)
  const result = await p.evaluate(async () => {
    const path = '/src/audio.ts'
    const { Sound } = await import(path)
    async function measure(kind: string, volume: number) {
      const rate = 48000,
        ctx = new OfflineAudioContext(1, rate * (kind === 'dense' ? 12 : 1), rate)
      const Native = window.AudioContext
      const wrapper = new Proxy(ctx, {
        get(obj, k) {
          if (k === 'state') return 'running'
          if (k === 'suspend' || k === 'resume') return async () => {}
          const value = Reflect.get(obj, k, obj)
          return typeof value === 'function' ? value.bind(obj) : value
        },
      })
      let sound
      try {
        window.AudioContext = function () {
          return wrapper
        } as any
        sound = new Sound()
        sound.set(volume)
      } finally {
        window.AudioContext = Native
      }
      const play = (kind: string) => sound.cue({ kind, amount: 3, index: 0, floor: 1, source: 'floor' })
      if (kind === 'dense') {
        for (let i = 1; i < 149; i++) {
          const n = i
          ctx.suspend(i * 0.08).then(() => {
            play('coin')
            if (n % 10 === 0) {
              play('land')
              play('combo')
            }
            if (n % 50 === 0) play('delivery')
            void ctx.resume()
          })
        }
      } else play(kind)
      const samples = (await ctx.startRendering()).getChannelData(0)
      let peak = 0,
        sum = 0
      for (const x of samples) {
        peak = Math.max(peak, Math.abs(x))
        sum += x * x
      }
      return {
        kind,
        volume,
        peak,
        rms: Math.sqrt(sum / samples.length),
        db: peak ? 20 * Math.log10(peak) : null,
      }
    }
    const rows = []
    for (const v of [0, 0.5, 1]) rows.push(await measure('launch', v))
    for (const k of ['coin', 'combo', 'delivery', 'upgrade', 'dense']) rows.push(await measure(k, 1))
    return rows
  })
  expect(result[0].peak).toBe(0)
  for (const row of result.slice(1)) {
    expect(row.peak).toBeGreaterThan(0.05)
    expect(row.peak).toBeLessThan(0.89)
  }
  if (browserName === 'chromium' && process.env.EVIDENCE)
    (await import('node:fs')).writeFileSync('reports/staged/04/audio.json', JSON.stringify(result, null, 2))
  if (browserName === 'chromium' && process.env.BU_RECORD === '1')
    (await import('node:fs')).writeFileSync('reports/fix/audio.json', JSON.stringify(result, null, 2))
})
