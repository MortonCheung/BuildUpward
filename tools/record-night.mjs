import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const out = 'reports/clips/'
const browser = await chromium.launch({ channel: 'chromium' })
const size = { width: 1280, height: 760 }
async function record(name, query, script) {
  const dir = await mkdtemp(join(tmpdir(), 'build-upward-'))
  const context = await browser.newContext({ viewport: size, recordVideo: { dir, size } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  const wait = (key, value) =>
    page.waitForFunction(([k, v]) => document.querySelector('main')?.dataset[k] === v, [key, String(value)], {
      timeout: 8000,
    })
  const pause = (t) => page.waitForTimeout(t)
  const snap = (id) => page.screenshot({ path: out + name + '-' + id + '.png' })
  const click = (id) => page.getByTestId(id).click({ timeout: 4000 })
  async function launch() {
    await wait('moving', false)
    const box = await page.getByTestId('lift').boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + 126, { steps: 18 })
    await wait('phase', 'drag')
    await pause(250)
    await page.mouse.up()
    await wait('phase', 'up')
  }
  try {
    await page.goto('http://127.0.0.1:5193/?seed=41&' + query)
    assert.equal(
      await page.locator('meta[name=build-upward]').getAttribute('content'),
      'BU-night-02:' + process.cwd(),
    )
    await wait('phase', 'idle')
    await pause(450)
    await script({ page, launch, wait, pause, click, snap })
    await pause(700)
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error(name, errors, await page.evaluate(() => ({ ...document.querySelector('main')?.dataset })))
    throw e
  } finally {
    await context.close()
    await page.video().saveAs(out + name + '.webm')
    await rm(dir, { recursive: true })
  }
  console.log('saved', name)
}
async function compare(mode) {
  await record(
    mode,
    'feel=' + mode + '&zoom=' + (mode === 'A' ? 'smooth' : 'direct'),
    async ({ page, launch, wait, pause, click, snap }) => {
      await snap('idle')
      await launch()
      await pause(215)
      await snap('rise')
      for (let i = 1; i <= 5; i++) {
        await wait('qte', true)
        await page.keyboard.press('Space')
        await wait('combo', i)
        await wait('phase', 'up')
        if (i === 3) await snap('combo')
      }
      await wait('phase', 'idle')
      await click('upgrade-1')
      await pause(450)
      await launch()
      await wait('phase', 'idle')
      await page.mouse.move(670, 420)
      for (const delta of [-130, -130, 130, 130]) {
        await page.mouse.wheel(0, delta)
        await pause(150)
      }
      await click('reset')
    },
  )
}
async function delivery() {
  await record('delivery', 'final=1&stress=36&speed=10', async ({ page, launch, wait, snap }) => {
    await launch()
    await page.waitForFunction(() => Number(document.querySelector('main').dataset.lit) > 8, null, {
      timeout: 5000,
    })
    await snap('lit')
    await wait('delivered', true)
    await snap('reward')
  })
}
async function district() {
  await record('district', '', async ({ click, wait, pause, launch, snap }) => {
    await click('overview')
    await click('site-1')
    await wait('selected', 1)
    await wait('moving', false)
    await click('crew')
    await wait('auto', true)
    await pause(650)
    await click('overview')
    await click('site-0')
    await wait('selected', 0)
    await wait('moving', false)
    await launch()
    await click('overview')
    await wait('moving', false)
    await wait('view', 'L2')
    await wait('moving', false)
    await pause(80)
    await snap('parallel')
    await pause(2200)
    await click('site-1')
    await wait('selected', 1)
  })
}
async function expansion() {
  await record(
    'expansion',
    'districts=2&final=pair&draft=1&speed=10',
    async ({ launch, wait, pause, click, snap }) => {
      await click('crew')
      await click('overview')
      await click('site-1')
      await wait('selected', 1)
      await wait('moving', false)
      await launch()
      await wait('delivered', true)
      await pause(700)
      await snap('choices')
      await click('choice-finisher')
      await click('district')
      await wait('selected', 2)
      await wait('moving', false)
      await click('crew')
      await click('overview')
      await click('site-3')
      await wait('selected', 3)
      await wait('moving', false)
      await launch()
      await click('overview')
      await wait('view', 'L2')
      await pause(700)
      await snap('business')
      await click('district')
      await wait('selected', 0)
      await click('choice-device')
      await pause(500)
    },
  )
}
const cases = { expansion, A: () => compare('A'), B: () => compare('B'), delivery, district }
try {
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(cases)) await cases[id]()
} finally {
  await browser.close()
}
