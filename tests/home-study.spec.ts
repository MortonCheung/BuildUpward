import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
test('R05.01 两套美术母版、三档网格及实际命中', async ({ browser, baseURL, browserName }) => {
  test.setTimeout(90000)
  const dest = process.env.STUDY_DIR
  const dir = dest + '/' + browserName
  if (dest) mkdirSync(dir, { recursive: true })
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: dest ? { dir: 'test-results/study', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await context.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  let expected
  const head = execSync('git rev-parse HEAD').toString().trim()
  try {
    for (const key of ['harbor', 'kiln'])
      for (const px of [32, 48, 64]) {
        const q = '/?seed=41&study=' + key + '&grid=' + px
        const go = async (extra = '') => {
          await p.goto(q + extra)
          await expect(p.locator('meta[name=bu-head]')).toHaveAttribute('content', head)
          await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
            'content',
            'BU-night-02:' + process.cwd(),
          )
          await p.waitForSelector('main[data-phase=idle]')
        }
        await go()
        const lift = p.getByTestId('lift')
        const box = await lift.boundingBox()
        expected ??= box
        expect(box).toEqual(expected)
        if (!dest) continue
        const capture = async (label: string) => {
          await p.waitForTimeout(420)
          await p.screenshot({ path: dir + '/' + key + px + label + '.png' })
        }
        await capture('-near')
        if (px === 48) {
          await p.keyboard.down('Space')
          await p.waitForSelector('main[data-charge="1"]')
          await p.keyboard.up('Space')
          await p.waitForSelector('main[data-phase=up]')
          await p.waitForSelector('main[data-phase=idle]')
          await go('&stress=36')
          await capture('-far')
          await p.setViewportSize({ width: 390, height: 844 })
          await capture('-portrait')
          await p.setViewportSize({ width: 1280, height: 720 })
        }
      }
    expect(errors).toEqual([])
  } finally {
    await context.close()
    if (dest) await p.video()!.saveAs(dir + '/study.webm')
  }
})

test('R05.02 正式槽位载入、缺图回退和运动对照', async ({ browser, browserName, baseURL }) => {
  const dir = process.env.HOME_TILES
  const context = await browser.newContext({
    baseURL,
    recordVideo: dir ? { dir: 'test-results/atlas', size: { width: 960, height: 540 } } : undefined,
  })
  const p = await context.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  const records = []
  try {
    for (const study of ['harbor', 'files']) {
      await p.goto('/?seed=41&study=' + study + '&grid=48')
      await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
        'content',
        execSync('git rev-parse HEAD').toString().trim(),
      )
      await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
        'content',
        'BU-night-02:' + process.cwd(),
      )
      await p.waitForSelector('main[data-phase=idle]')
      if (study === 'files')
        await p.waitForFunction(async () => {
          const path = '/src/render/catalog.ts'
          return (await import(path)).assetRevision() >= 2
        })
      expect(
        await p.evaluate(async () => {
          const path = '/src/render/catalog.ts',
            brush = '/src/render/brush.ts'
          const lib = await import(path)
          const t = (await import(brush)).paint(8, 512, () => {})
          const ok = t === lib.visual('home.sky', t)
          t.destroy(true)
          return ok
        }),
      ).toBe(true)
      if (dir) await p.screenshot({ path: dir + '/' + browserName + study + '.jpg' })
      const box = await p.getByTestId('lift').boundingBox()
      await p.keyboard.down('Space')
      await p.waitForSelector('main[data-charge="1"]')
      await p.keyboard.up('Space')
      await p.waitForSelector('main[data-phase=up]')
      await p.waitForSelector('main[data-phase=idle]')
      records.push([
        box,
        await p.locator('main').getAttribute('data-coins'),
        await p.locator('main').getAttribute('data-height'),
      ])
    }
    expect(records[0]).toEqual(records[1])
    expect(errors).toEqual([])
  } finally {
    await context.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
