import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
const families = ['office', 'commerce']
for (const [i, family] of families.entries())
  test('R06 CBD ' + family, async ({ browser, browserName, baseURL }) => {
    test.setTimeout(85000)
    const dir = process.env.DISTRICT_FILM
    const c = await browser.newContext({
      baseURL,
      viewport: { width: 1280, height: 720 },
      recordVideo: dir ? { dir: 'test-results/district', size: { width: 960, height: 540 } } : undefined,
    })
    const p = await c.newPage()
    const errors: string[] = []
    p.on('pageerror', (e) => errors.push(e.message))
    try {
      await p.addInitScript(() => {
        const now = performance.now.bind(performance)
        let t = 0
        performance.now = () => now() + t
        Object.assign(window, {
          stepSite: (ms: number) => {
            t += ms
          },
        })
      })
      await p.goto('/?lab=1&seed=41&work=4&speed=6&site=' + (i + 2))
      await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
        'content',
        execSync('git rev-parse HEAD').toString().trim(),
      )
      await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
        'content',
        'BU-night-02:' + process.cwd(),
      )
      const main = p.locator('main')
      await expect(main).toHaveAttribute('data-height', '0')
      const sheet = await p.evaluate(async (family) => {
        const path = '/src/render/materials.ts'
        const mat = (await import(path)).materials()
        const tiles = mat[family]
        const seen = new Set()
        for (const tile of tiles) {
          const cv = tile.source.resource
          if (cv.width === 202 && cv.getContext('2d').getImageData(68, 0, 66, 48).data.some(Boolean))
            throw Error('shaft')
          seen.add(cv.toDataURL())
        }
        for (const t of mat.digits) t.destroy(false)
        const { digits, ...rest } = mat
        for (const t of Object.values(rest).flat() as any[]) t.destroy(true)
        return seen.size
      }, family)
      expect(sheet).toBe(24)
      const shot = async (name: string) => {
        if (dir) await p.screenshot({ path: dir + '/' + browserName + '-' + family + '-' + name + '.jpg' })
      }
      await shot('empty')
      await p.keyboard.down('Space')
      await expect(main).toHaveAttribute('data-charge', '1')
      await p.keyboard.up('Space')
      await p.waitForTimeout(640)
      await shot('first')
      await p.waitForSelector('main[data-phase=idle]')
      await p.getByTestId('crew').click()
      const advance = (ms: number) =>
        p.evaluate(
          (ms) =>
            new Promise<void>((done) => {
              ;(window as any).stepSite(ms)
              requestAnimationFrame(() => requestAnimationFrame(() => done()))
            }),
          ms,
        )
      for (let n = 0; n < 240 && (await main.getAttribute('data-delivered')) === 'false'; n++) {
        await advance(4500)
        if (n === 7) await shot('mid')
      }
      await expect(main).toHaveAttribute('data-delivered', 'true')
      await shot('complete')
      await p.waitForSelector('main[data-service=true]', { timeout: 10000 })
      await p.mouse.move(675, 544)
      await p.mouse.wheel(0, -930)
      await p.waitForTimeout(680)
      await shot('service')
      expect(errors).toEqual([])
    } finally {
      await c.close()
      if (dir) await p.video()!.saveAs(dir + '/' + browserName + '-' + family + '.webm')
    }
  })
