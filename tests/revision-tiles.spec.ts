import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'

test('R01.03 施工接触图、实际单趟与静止远景', async ({ browser, browserName, baseURL }) => {
  const dir = 'reports/revision/R01/' + browserName
  const capture = !!process.env.REV_TILES
  if (capture) mkdirSync(dir, { recursive: true })
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    recordVideo: capture ? { dir: 'test-results/tiles', size: { width: 960, height: 600 } } : undefined,
  })
  const p = await c.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  try {
    await p.goto('/?lab=1&seed=41&fine=1')
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    await p.waitForSelector('main[data-phase=idle]')
    const make = () =>
      p.evaluate(async () => {
        const path = '/src/render/work-tile.ts'
        const { paintWork } = await import(path)
        const cv = document.createElement('canvas')
        cv.width = 5 * 144
        cv.height = 4 * 56
        const ctx = cv.getContext('2d')!
        ctx.fillStyle = '#c0d5dc'
        ctx.fillRect(0, 0, cv.width, cv.height)
        const unique = new Set<string>()
        for (let i = 0; i <= 20; i++) {
          const tile = document.createElement('canvas')
          tile.width = 128
          tile.height = 32
          paintWork(tile.getContext('2d'), i)
          unique.add(tile.toDataURL())
          if (!i) continue
          const x = ((i - 1) % 5) * 144 + 8,
            y = Math.floor((i - 1) / 5) * 56
          ctx.fillStyle = '#162838'
          ctx.fillText(String(i), x, y + 13)
          ctx.drawImage(tile, x, y + 17)
        }
        return { n: unique.size, url: cv.toDataURL() }
      })
    const sheet = await make()
    expect(sheet.n).toBe(21)
    if (capture) writeFileSync(dir + '/units.png', Buffer.from(sheet.url.split(',')[1], 'base64'))
    const clip = { x: 646, y: 208, width: 60, height: 280 }
    const before = await p.screenshot({ clip })
    await p.reload()
    await p.waitForSelector('main[data-phase=idle]')
    expect(await make()).toEqual(sheet)
    await p.keyboard.down('Space')
    await p.waitForSelector('main[data-charge="1"]')
    await p.keyboard.up('Space')
    await p.waitForSelector('main[data-phase=up]')
    await p.waitForSelector('main[data-phase=idle]')
    await p.waitForTimeout(900)
    expect((await p.screenshot({ clip })).equals(before)).toBe(false)
    if (capture) await p.screenshot({ path: dir + '/after.png' })
    await p.goto('/?stress=1000000&fine=1&seed=41')
    await p.waitForSelector('main[data-phase=idle]')
    await p.waitForTimeout(650)
    const tower = { x: 732, y: 138, width: 54, height: 310 }
    const far = await p.screenshot({ clip: tower })
    await p.waitForTimeout(480)
    expect((await p.screenshot({ clip: tower })).equals(far)).toBe(true)
    expect(errors).toEqual([])
  } finally {
    await c.close()
    if (capture) await p.video()!.saveAs(dir + '/work.webm')
  }
})

test('R07.05 减少闪光可逆且照常施工', async ({ page: p }) => {
  await p.goto('/?seed=41&fine=1')
  await p.getByRole('button', { name: '混音设置' }).click()
  const dim = p.getByRole('button', { name: /减少闪光/ })
  await dim.click()
  await expect(dim).toHaveAttribute('aria-pressed', 'true')
  await p.getByRole('button', { name: '混音设置' }).click()
  await p.locator('main').evaluate(() => (document.activeElement as HTMLElement)?.blur())
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=up]')
  await p.waitForSelector('main[data-phase=idle]')
  await p.getByRole('button', { name: '混音设置' }).click()
  await dim.click()
  await expect(dim).toHaveAttribute('aria-pressed', 'false')
})
