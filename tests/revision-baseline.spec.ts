import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
test('R00.01 固定种子视觉基线', async ({ browser, browserName, baseURL }) => {
  test.skip(!process.env.REV_BASELINE)
  test.setTimeout(95000)
  const dir = (process.env.PROFILE_DIR ?? 'reports/revision/R00') + '/' + browserName
  mkdirSync(dir, { recursive: true })
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: 'test-results/base', size: { width: 1152, height: 720 } },
  })
  const p = await c.newPage()
  p.setDefaultTimeout(6000)
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const head = execSync('git rev-parse HEAD').toString().trim()
  const main = p.locator('main')
  const log: unknown[] = []
  const shot = async (name: string) => {
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 85 })
    log.push({ name, url: p.url(), ...(await main.evaluate((e) => ({ ...e.dataset }))) })
  }
  async function start(s: string) {
    await p.goto('/?lab=1&seed=41&' + s)
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute('content', head)
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    await expect(main).toHaveAttribute('data-phase', 'idle')
    await p.waitForTimeout(380)
  }
  async function launch() {
    await p.keyboard.down('Space')
    await expect(main).toHaveAttribute('data-charge', '1')
    await p.keyboard.up('Space')
  }
  try {
    await start('stage=1&crew=locked')
    await shot('home')
    await launch()
    await p.waitForFunction(() => document.querySelector('main')?.dataset.qte === 'true', undefined, {
      timeout: 5000,
    })
    await p.keyboard.press('Space')
    await p.waitForSelector('main[data-phase=up][data-combo="1"]')
    await shot('burst')
    await p.waitForSelector('main[data-phase=idle]')
    await start('work=4')
    await launch()
    await p.waitForSelector('main[data-phase=down]')
    await shot('work')
    await start('stage=5')
    await p.evaluate(() => {
      let prev = 0
      const samples: number[] = []
      ;(window as any).samples = samples
      function frame(t: number) {
        if (prev) samples.push(t - prev)
        prev = t
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    for (const [id, label] of [
      [0, 'return'],
      [2, 'cbd'],
      [4, 'peak'],
      [5, 'moon'],
      [6, 'deep'],
    ] as const) {
      await p.getByTestId('focus-' + id).click()
      await expect(main).toHaveAttribute('data-selected', String(id))
      await p.waitForTimeout(1100)
      await expect(main).toHaveAttribute('data-moving', 'false')
      await shot(label)
    }
    const frames = await p.evaluate(() => {
      const a: number[] = (window as any).samples.sort((a: number, b: number) => a - b)
      return {
        n: a.length,
        p95: a[Math.floor(0.95 * a.length)],
        p99: a[Math.floor(0.99 * a.length)],
        over50: a.filter((n) => n > 50).length,
      }
    })
    await start('pending=1&prize=1')
    await expect(p.getByTestId('prize')).toContainText('领取')
    await shot('prize')
    await start('final=1&draft=1')
    await launch()
    await p.getByTestId('tear').click()
    await expect(p.locator('.choices button')).toHaveCount(3)
    await shot('draft')
    await p.getByTestId('choice-momentum').click()
    await expect(p.locator('.choices button')).toHaveCount(0)
    expect(errors).toEqual([])
    writeFileSync(
      dir + '/run.json',
      JSON.stringify({ head, browser: browser.version(), frames, log, errors }, null, 2),
    )
  } finally {
    await c.close()
    await p.video()!.saveAs(dir + '/journey.webm')
  }
})
