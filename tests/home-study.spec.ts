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
