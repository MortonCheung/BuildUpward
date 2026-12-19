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

test('R08.03 十分钟跨区与回收', async ({ page: p, browserName, browser }) => {
  test.skip(browserName !== 'chromium' || !process.env.SOAK)
  test.setTimeout(780000)
  const fs = await import('node:fs')
  const file = 'reports/revision/R08/perf/soak.json'
  await start(p, '&lab=1&stage=5')
  const c = await p.context().newCDPSession(p)
  await c.send('Performance.enable')
  const rows = []
  const errors: string[] = []
  p.on('pageerror', e => errors.push(e.message))
  const gpu = await p.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    return ext && gl?.getParameter(ext.UNMASKED_RENDERER_WEBGL)
  })
  await p.evaluate(() => {
    const w = window as any
    w.framesMs = []
    let last = 0
    requestAnimationFrame(function sample(t) {
      if (last) w.framesMs.push(t - last)
      last = t
      requestAnimationFrame(sample)
    })
  })
  let switches = 0
  const t = performance.now()
  for (let checkpoint = 1; checkpoint <= 20; checkpoint++) {
    do {
      for (const id of [0, 2, 4, 5, 6]) {
        await p.getByTestId('focus-' + id).click()
        await p.waitForTimeout(900)
        switches++
      }
    } while (performance.now() - t < checkpoint * 30000)
    const before = (await c.send('Runtime.getHeapUsage')).usedSize
    const gc = performance.now()
    await c.send('HeapProfiler.collectGarbage')
    const gcRoundTrip = performance.now() - gc
    const heap = (await c.send('Runtime.getHeapUsage')).usedSize
    const cpu = Object.fromEntries((await c.send('Performance.getMetrics')).metrics
      .filter(m => ['TaskDuration', 'ScriptDuration', 'Nodes', 'JSHeapTotalSize'].includes(m.name))
      .map(m => [m.name, m.value]))
    const stats = await p.evaluate(() => {
      const w = window as any
      const frames = (w.framesMs.splice(0) as number[]).sort((a,b) => a-b)
      const q = (n: number) => +frames[Math.floor(frames.length*n)].toFixed(2)
      const { objects, textures, texturePixels, towers, peakParticles, renders } = w.__bu.stats()
      return { objects, textures, texturePixels, towers, peakParticles, renders,
        frames: frames.length, p50: q(.5), p95: q(.95), p99: q(.99), over50: frames.filter(f => f > 50).length }
    })
    rows.push({ seconds: (performance.now()-t)/1000, switches, before, heap, gcRoundTrip, cpu, ...stats })
    fs.writeFileSync(file + '.tmp', JSON.stringify({ head: execSync('git rev-parse HEAD').toString().trim(),
      version: browser.version(), gpu, viewport: p.viewportSize(), rows, errors }, null, 2))
    fs.renameSync(file + '.tmp', file)
  }
  expect(errors).toEqual([])
  expect(new Set(rows.map(r => r.texturePixels)).size).toBe(1)
  expect(rows.every(r => r.towers <= 7 && r.frames > 0)).toBe(true)
  await c.detach()
})

test('R08.03 低画质可逆，切换不重置游戏', async ({browser, browserName, baseURL}) => {
  const dir = process.env.QUALITY_FILM
  const ctx = await browser.newContext({
    baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    recordVideo: dir ? {dir: 'test-results/quality', size:{width:390,height:844}} : undefined,
  })
  const p = await ctx.newPage()
  try {
    await start(p)
    const game = p.locator('main')
    const width = () => p.locator('#world canvas').evaluate(c => (c as HTMLCanvasElement).width)
    const original = await width()
    const settings = p.getByRole('button', {name: '混音设置'})
    const low = p.getByRole('button', {name: /低画质/})
    await settings.click()
    await low.click()
    await expect(low).toHaveAttribute('aria-pressed','true')
    await expect.poll(width).toBe(390)
    await settings.click()
    await game.evaluate(() => (document.activeElement as HTMLElement)?.blur())
    await p.keyboard.down('Space')
    await p.waitForSelector('main[data-charge="1"]')
    await p.keyboard.up('Space')
    await p.waitForSelector('main[data-phase=up]')
    await p.waitForSelector('main[data-phase=idle]')
    const balance = await game.getAttribute('data-coins')
    expect(Number(balance)).toBeGreaterThan(0)
    await settings.click()
    await low.click()
    await expect(low).toHaveAttribute('aria-pressed','false')
    await expect.poll(width).toBe(original)
    expect(original).toBeGreaterThan(390)
    await expect(game).toHaveAttribute('data-coins', balance!)
    await expect(game).toHaveAttribute('data-flight','1')
  } finally {
    await ctx.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
