// 世界比例与镜头验收截图。usage: node tools/capture.mjs <tag> [baseURL]
// 对同一视口输出各楼层高度的静态构图，用于修改前后对比。
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const tag = process.argv[2] ?? 'baseline'
const base = process.argv[3] ?? 'http://127.0.0.1:5199'
mkdirSync('screenshots/' + tag, { recursive: true })
const browser = await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

// stress 参数给单楼指定层数；floor 记录施工高度后的稳定构图。
async function shot(name, query, settle = 2200) {
  await page.goto(base + '/' + query)
  await page.waitForFunction(() => document.querySelector('[data-testid=lift]'), null, { timeout: 8000 })
  await page.waitForTimeout(settle)
  await page.screenshot({ path: `screenshots/${tag}/${name}.png` })
  const data = await page.evaluate(() => {
    const m = document.querySelector('main')
    return m ? { ...m.dataset } : null
  })
  console.log(name, JSON.stringify(data))
}

for (const floors of [6, 9, 18, 32, 48]) {
  await shot(`floors-${floors}`, `?seed=7&stress=${floors}`)
}
await shot('natural', '?seed=7')
await shot('district', '?seed=7&stress=36')
console.log('errors:', errors)
await browser.close()
