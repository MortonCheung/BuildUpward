import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
test('R07.03 住宅移动光、接触影与低配回退', async ({ browser, browserName, baseURL }) => {
  test.setTimeout(42000)
  const dir = process.env.LIGHT_FILM
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: dir ? { dir: 'test-results/light', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await c.newPage()
  const results = []
  try {
    for (const choice of ['off', 'on', 'low']) {
      await p.goto('/?seed=41&light=' + (choice === 'off' ? 0 : 1) + (choice === 'low' ? '&quality=low' : ''))
      await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
        'content',
        execSync('git rev-parse HEAD').toString().trim(),
      )
      await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
        'content',
        'BU-night-02:' + process.cwd(),
      )
      await p.waitForSelector('main[data-phase=idle]')
      await p.waitForTimeout(460)
      await p.evaluate(async () => {
        const { WorkLights } = await import('/src/render/lights.ts' as string)
        const old = WorkLights.prototype.project
        const w = window as any
        w.lamps = []
        WorkLights.prototype.project = function (...args: any[]) {
          old.apply(this, args)
          w.lamps.push([args[0], this.spill.y, this.contact.alpha])
        }
      })
      if (dir) await p.screenshot({ path: dir + '/' + browserName + '-' + choice + '.jpg' })
      await p.evaluate(() => {
        const w = window as any
        let last = performance.now()
        w.times = []
        function frame() {
          const now = performance.now()
          w.times.push(now - last)
          last = now
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      })
      await p.keyboard.down('Space')
      await p.waitForSelector('main[data-charge="1"]')
      await p.keyboard.up('Space')
      await p.waitForSelector('main[data-phase=up]')
      await p.waitForTimeout(310)
      if (dir) await p.screenshot({ path: dir + '/' + browserName + '-' + choice + '-up.jpg' })
      await p.waitForSelector('main[data-phase=idle]')
      const sample = await p.evaluate(() => {
        const w = window as any
        const times = w.times.slice(1).sort((a: number, b: number) => a - b)
        return {
          lamps: w.lamps,
          n: times.length,
          p95: times[Math.floor(times.length * 0.95)],
          p99: times[Math.floor(times.length * 0.99)],
          long: times.filter((n: number) => n > 50).length,
        }
      })
      if (choice === 'on') {
        expect(sample.lamps.some((l: number[]) => l[1] < -400 && l[2] === 0)).toBe(true)
        expect(sample.lamps.some((l: number[]) => l[2] > 0.6)).toBe(true)
      } else expect(sample.lamps.length).toBe(0)
      results.push({ choice, ...sample })
    }
    if (dir) writeFileSync(dir + '/' + browserName + '.json', JSON.stringify(results))
  } finally {
    await c.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
