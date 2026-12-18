import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
test('R07.01 真实整井扫光定位与五帧采样', async ({ browser, browserName, baseURL }) => {
  test.setTimeout(50000)
  const dir = process.env.SWEEP_FILM
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: dir ? { dir: 'test-results/shaft', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await c.newPage()
  p.setDefaultTimeout(5000)
  try {
    for (const n of [9, 48]) {
      await p.goto('/?seed=41&stress=' + n + (n === 9 ? '&quality=low' : ''))
      await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
        'content',
        execSync('git rev-parse HEAD').toString().trim(),
      )
      await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
        'content',
        'BU-night-02:' + process.cwd(),
      )
      await p.waitForSelector('main[data-phase=idle]')
      await p.evaluate(async () => {
        const { Impulse } = await import('/src/render/impulse.ts' as string)
        const { sweepPose } = await import('/src/render/sweep.ts' as string)
        const old = Impulse.prototype.step,
          w = window as any
        w.rows = []
        Impulse.prototype.step = function (...args: any[]) {
          const result = old.apply(this, args),
            { game: g, view: v } = args[0],
            b = this.beams[0]
          if (g.sweepPlan && g.sweepAge <= 0.53) {
            const pose = sweepPose(g.sweepAge, g.sweepPlan)
            w.plan = g.sweepPlan
            w.rows.push({
              id: g.sweepPlan.flightId,
              age: g.sweepAge,
              width: b.width / v.floor,
              visible: b.visible,
              top: (v.ground - b.y + b.height) / v.floor,
              bottom: (v.ground - b.y) / v.floor,
              pose,
            })
          }
          return result
        }
      })
      await p.keyboard.down('Space')
      await p.waitForSelector('main[data-charge="1"]')
      await p.keyboard.up('Space')
      await p.waitForFunction(() => document.querySelector('main')?.dataset.qte === 'true')
      await p.keyboard.press('Space')
      // Slow the real presentation after hit. The game clock still advances monotonically.
      await p.evaluate(() => {
        const orig = performance.now.bind(performance),
          start = orig()
        performance.now = () => start + (orig() - start) * 0.25
      })
      await p.mouse.move(675, 370)
      await p.mouse.wheel(0, -80)
      await p.waitForFunction(() => (window as any).rows.some((s: any) => s.age > 0.45))
      const data = await p.evaluate(async () => {
        const { sweepPose } = await import('/src/render/sweep.ts' as string)
        const rows = (window as any).rows
        const { A, B, C } = rows[0].pose
        const fixed = [0, A, A + B, A + B + C * 0.5, A + B + C].map((t) => ({
          t,
          ...sweepPose(t, (window as any).plan),
        }))
        return { rows, fixed }
      })
      const live = data.rows.filter((r: any) => r.visible)
      expect(live.length).toBeGreaterThan(6)
      for (const r of live) {
        expect(r.id).toBe(2)
        expect(r.width).toBeCloseTo(1.02 * 1.34, 4)
        expect(r.top).toBeCloseTo(r.pose.head, 4)
        expect(r.bottom).toBeCloseTo(r.pose.tail, 4)
      }
      expect(live.some((r: any) => r.bottom > 0 && r.top > n)).toBe(true)
      expect(data.rows.at(-1).visible).toBe(false)
      if (dir) writeFileSync(dir + '/' + browserName + n + '.json', JSON.stringify(data, null, 2))
    }
  } finally {
    await c.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
