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
test('P08.01 运行采样', async ({ page: p, browser, browserName }) => {
  test.skip(browserName !== 'chromium' || !process.env.PROFILE, '仅 PROFILE 下采样 Chromium CDP')
  test.setTimeout(95000)
  const report = {
    head: execSync('git rev-parse HEAD').toString().trim(),
    host: execSync('sysctl -n machdep.cpu.brand_string').toString().trim(),
    browserName,
    version: browser.version(),
    viewport: p.viewportSize(),
    cases: [] as unknown[],
  }
  for (const query of ['&stress=36', '&stress=1000000', '&lab=1&stage=2']) {
    await start(p, query)
    const dev = await p.context().newCDPSession(p)
    const heap = async () => {
      await dev.send('HeapProfiler.collectGarbage')
      return (await dev.send('Runtime.getHeapUsage')).usedSize
    }
    if (query.includes('lab')) {
      await p.getByTestId('crew').click()
      await p.getByTestId('focus-3').click()
      await p.getByTestId('team').click()
      await p.getByTestId('crew').click()
      await p.mouse.move(650, 300)
      await p.mouse.down()
      await p.mouse.move(50, 320, { steps: 16 })
      await p.mouse.up()
    } else if (query.includes('36')) await p.getByTestId('crew').click()
    await p.waitForTimeout(1000)
    const before = await heap()
    const data = await p.evaluate(async () => {
      const metrics = { logic: 0, tower: 0, draws: 0 },
        times: number[] = []
      const wrap = (proto: any, k: string, field: 'logic' | 'tower') => {
        const fn = proto[k]
        proto[k] = function (...args: any[]) {
          const t = performance.now()
          const result = fn.apply(this, args)
          metrics[field] += performance.now() - t
          return result
        }
      }
      wrap((await import('/src/core/game.ts' as string)).Game.prototype, 'tick', 'logic')
      wrap((await import('/src/render/tower.ts' as string)).Tower.prototype, 'updateFrame', 'tower')
      for (const proto of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype] as any[])
        for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
          const fn = proto[k]
          if (fn)
            proto[k] = function (...args: any[]) {
              metrics.draws++
              return fn.apply(this, args)
            }
        }
      const stats = () => (window as any).__bu.stats()
      const first = stats()
      const frame = () => new Promise<number>((r) => requestAnimationFrame(r))
      let t = await frame()
      const start = t
      while (t - start < 6000) {
        const n = await frame()
        times.push(n - t)
        t = n
      }
      times.sort((a, b) => a - b)
      const q = (v: number) => +times[Math.floor(v * times.length)].toFixed(2)
      return {
        dpr: devicePixelRatio,
        frames: times.length,
        p50: q(0.5),
        p95: q(0.95),
        p99: q(0.99),
        long50: times.filter((t) => t > 50).length,
        metrics,
        first,
        last: stats(),
      }
    })
    report.cases.push({ query, before, after: await heap(), ...data })
    await dev.detach()
  }
  ;(await import('node:fs')).writeFileSync(
    (process.env.PROFILE_DIR ?? 'reports/program') + '/' + process.env.PROFILE + '.json',
    JSON.stringify(report, null, 2),
  )
})
test('P08.01 重复切楼资源趋势', async ({ page: p, browserName }) => {
  test.skip(browserName !== 'chromium' || !process.env.PROFILE)
  test.setTimeout(110000)
  await start(p, '&lab=1&stage=5')
  const c = await p.context().newCDPSession(p)
  const samples = []
  for (let i = 0; i < 12; i++) {
    for (const id of [0, 2, 4, 5, 6]) {
      await p.getByTestId('focus-' + id).click()
      await p.waitForTimeout(900)
    }
    await c.send('HeapProfiler.collectGarbage')
    samples.push({
      switches: (i + 1) * 5,
      heap: (await c.send('Runtime.getHeapUsage')).usedSize,
      ...(await p.evaluate(() => (window as any).__bu.stats())),
    })
  }
  expect(new Set(samples.map((s) => s.texturePixels)).size).toBe(1)
  expect(samples.every((s) => s.towers <= 7)).toBe(true)
  ;(await import('node:fs')).writeFileSync(
    (process.env.PROFILE_DIR ?? 'reports/program') + '/switch.json',
    JSON.stringify(samples, null, 2),
  )
})
