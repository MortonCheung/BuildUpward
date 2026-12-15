// 真实试玩录屏。usage: node tools/record.mjs [baseURL]
// 录制：鼠标拖拽蓄力、空格蓄力、建筑成长与镜头拉远、手动缩放、连续 QTE、工人环境活动。
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = process.argv[2] ?? 'http://127.0.0.1:5199'
mkdirSync('screenshots/recordings', { recursive: true })
const browser = await chromium.launch({ channel: 'chromium' })
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  recordVideo: { dir: 'screenshots/recordings', size: { width: 1440, height: 900 } },
  recordHar: { path: 'screenshots/recordings/session.zip' },
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const game = () => page.locator('main')
const attr = (k) => game().getAttribute('data-' + k)
const wait = (k, v, timeout = 8000) =>
  page.waitForFunction(([kk, vv]) => document.querySelector('main')?.dataset[kk] === vv, [k, v], { timeout })

await page.goto(base + '/?seed=7')
await wait('phase', 'idle')
await page.waitForTimeout(800)

// 1) 鼠标拖拽蓄力 → 发射。
const box = (await page.getByTestId('lift').boundingBox())
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
await page.mouse.down()
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 150, { steps: 12 })
await page.waitForTimeout(500)
await page.mouse.up()
await wait('phase', 'down')
await wait('phase', 'idle')

// 2) 空格蓄力 → 发射。
await page.keyboard.down('Space')
await page.waitForTimeout(1000)
await page.keyboard.up('Space')
await wait('phase', 'up')

// 3) 连续 QTE（空格）。
for (let i = 1; i <= 5; i++) {
  await wait('qte', 'true')
  await page.keyboard.down('Space')
  await page.keyboard.up('Space')
  await wait('combo', String(i))
}

// 4) 建筑成长与镜头拉远（多次满拉把楼盖高）。
for (let i = 0; i < 4; i++) {
  await wait('phase', 'idle')
  await page.keyboard.down('Space')
  await page.waitForTimeout(1050)
  await page.keyboard.up('Space')
  await wait('phase', 'down')
}
await wait('phase', 'idle')
await page.waitForTimeout(600)

// 5) 手动镜头连续缩放（滚轮）L1→L2→L1。
for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 220); await page.waitForTimeout(90) }
await page.waitForTimeout(500)
for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -220); await page.waitForTimeout(90) }
await page.waitForTimeout(500)

// 6) 点击建筑聚焦 + 复位。
await page.getByTestId('overview').click()
await page.waitForTimeout(700)
await page.getByTestId('site-1').click()
await page.waitForTimeout(900)
await page.keyboard.press('0')
await page.waitForTimeout(600)

// 7) 工人与环境独立活动（静置观察 3s）。
await page.waitForTimeout(3000)

console.log('errors:', errors)
console.log('final:', await attr('phase'), await attr('height'), await attr('combo'))
await ctx.close()
await browser.close()
console.log('视频输出 → screenshots/recordings/')
