import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
test('R05.04 帧表脚底、搬运敲击和竣工住户', async ({ browser, browserName, baseURL }) => {
  const dir = process.env.ACTOR_FILM
  if (dir) mkdirSync(dir, { recursive: true })
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: dir ? { dir: 'test-results/actors', size: { width: 1152, height: 648 } } : undefined,
  })
  const p = await c.newPage()
  const errs: string[] = []
  p.on('pageerror', (e) => errs.push(e.message))
  try {
    const start = async (q: string) => {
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
    await start('')
    const sheet = await p.evaluate(async () => {
      const path = '/src/render/actors.ts',
        { pose } = await import(path)
      const sheet = document.createElement('canvas')
      sheet.width = sheet.height = 384
      const ctx = sheet.getContext('2d')!
      ctx.fillStyle = '#cce1e4'
      ctx.fillRect(0, 0, 384, 384)
      ctx.imageSmoothingEnabled = false
      for (let i = 0; i < 16; i++) {
        const frame = document.createElement('canvas')
        frame.width = frame.height = 24
        const pen = frame.getContext('2d')!
        pose(pen, i)
        if (i < 12 && !pen.getImageData(0, 23, 24, 1).data.some(Boolean)) throw Error('脚底漂移')
        ctx.drawImage(frame, (i % 4) * 96, Math.floor(i / 4) * 96, 96, 96)
      }
      return sheet.toDataURL()
    })
    if (dir) writeFileSync(dir + '/' + browserName + '.png', Buffer.from(sheet.split(',')[1], 'base64'))
    const fire = async () => {
      await p.keyboard.down('Space')
      await p.waitForSelector('main[data-charge="1"]')
      await p.keyboard.up('Space')
      await p.waitForSelector('main[data-phase=up]')
      await p.waitForSelector('main[data-phase=idle]')
    }
    await fire()
    await p.waitForTimeout(1400)
    await start('&stress=6&final=1')
    await fire()
    await expect(p.locator('main')).toHaveAttribute('data-delivered', 'true')
    await p.waitForTimeout(2500)
    if (dir) await p.screenshot({ path: dir + '/' + browserName + '-residents.jpg' })
    expect(errs).toEqual([])
  } finally {
    await c.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
