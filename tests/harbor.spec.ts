import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
test('R05.03 二十种工况、中央井留空和整楼运营', async ({ browser, browserName, baseURL }) => {
  test.setTimeout(75000)
  const dir = process.env.HARBOR_FILM
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: dir ? { dir: 'test-results/harbor', size: { width: 960, height: 540 } } : undefined,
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
        stepHarbor: (ms: number) => {
          t += ms
        },
      })
    })
    await p.goto('/?seed=41&empty=1')
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    await p.waitForSelector('main[data-phase=idle]')
    const sheet = await p.evaluate(async () => {
      const path = '/src/render/harbor.ts'
      const { harborFloor } = await import(path)
      const canvas = document.createElement('canvas')
      canvas.width = 1100
      canvas.height = 308
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#c7dae0'
      ctx.fillRect(0, 0, 1100, 308)
      const seen = new Set()
      for (let i = 0; i < 20; i++) {
        const tile = document.createElement('canvas')
        tile.width = 202
        tile.height = 48
        const pen = tile.getContext('2d')!
        harborFloor(pen, i + 1)
        seen.add(tile.toDataURL())
        if (pen.getImageData(68, 0, 66, 48).data.some(Boolean)) throw Error('井内残留像素')
        const x = (i % 5) * 220 + 8,
          y = Math.floor(i / 5) * 77
        ctx.fillStyle = '#17283d'
        ctx.fillText(String(i + 1), x, y + 14)
        ctx.drawImage(tile, x, y + 20)
      }
      return { count: seen.size, url: canvas.toDataURL() }
    })
    expect(sheet.count).toBe(20)
    if (dir) {
      mkdirSync(dir, { recursive: true })
      writeFileSync(dir + '/' + browserName + '-20.png', Buffer.from(sheet.url.split(',')[1], 'base64'))
    }
    const shot = async (name: string) => {
      if (dir) await p.screenshot({ path: dir + '/' + browserName + name + '.jpg' })
    }
    const main = p.locator('main')
    await expect(main).toHaveAttribute('data-height', '0')
    await shot('empty')
    await p.keyboard.down('Space')
    await p.waitForSelector('main[data-charge="1"]')
    await p.keyboard.up('Space')
    await p.waitForSelector('main[data-phase=up]')
    await p.waitForSelector('main[data-phase=idle]')
    await p.getByTestId('crew').click()
    const advance = (ms: number) =>
      p.evaluate(
        (ms) =>
          new Promise<void>((done) => {
            ;(window as any).stepHarbor(ms)
            requestAnimationFrame(() => requestAnimationFrame(() => done()))
          }),
        ms,
      )
    for (let i = 0; i < 440 && (await main.getAttribute('data-delivered')) === 'false'; i++) {
      if (
        Number(await main.getAttribute('data-height')) >= 36 &&
        (await main.getAttribute('data-phase')) === 'up' &&
        Number(await main.getAttribute('data-flight')) > 50
      )
        await p.waitForTimeout(250)
      await advance(800)
      if (i === 24) await shot('construction')
    }
    await expect(main).toHaveAttribute('data-delivered', 'true')
    await expect(main).toHaveAttribute('data-height', '36')
    await p.waitForSelector('main[data-service=true]', { timeout: 10000 })
    await shot('operating')
    expect(errors).toEqual([])
  } finally {
    await c.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
