import { test, expect, type Page } from '@playwright/test'
import { execSync } from 'node:child_process'
async function open(p: Page, q = '') {
  await p.goto('/?seed=41' + q)
  for (const [name, value] of [
    ['bu-head', execSync('git rev-parse HEAD').toString().trim()],
    ['build-upward', 'BU-night-02:' + process.cwd()],
  ])
    await expect(p.locator('meta[name=' + name + ']')).toHaveAttribute('content', value)
  await p.waitForSelector('main[data-phase=idle]')
}
test('01.01 双楼运营实录', async ({ browser, browserName }) => {
  test.setTimeout(45000)
  const c = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: 'test-results/movie', size: { width: 1280, height: 720 } },
  })
  const p = await c.newPage()
  await open(p, '&final=pair&speed=10&campaign=1')
  await p.getByTestId('crew').click()
  await p.getByTestId('overview').click()
  await p.getByTestId('site-1').click()
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-delivered=true]')
  await p.getByTestId('overview').click()
  await p.waitForFunction(() =>
    JSON.parse(localStorage.getItem('bu-lab:' + location.search) ?? 'null')
      ?.sites.slice(0, 2)
      .every((s: any) => s.service.trip >= 3),
  )
  await c.close()
  if (browserName === 'chromium' && process.env.STAGE_RECORD)
    await p.video()!.saveAs('reports/staged/01/stops.webm')
})
test('01.02 拖过邻楼不切目标，离屏弹射，取消与复位', async ({ page: p, browserName }) => {
  await open(p)
  const main = p.locator('main')
  await p.mouse.move(1060, 300)
  await p.mouse.down()
  await p.mouse.move(90, 455, { steps: 9 })
  await p.mouse.up()
  await expect(main).toHaveAttribute('data-camera', 'free')
  await expect(main).toHaveAttribute('data-selected', '0')
  await expect.poll(async () => Number(await main.getAttribute('data-origin'))).toBeLessThan(0)
  const origin = await main.getAttribute('data-origin')
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('main[data-phase=up]')
  if (browserName === 'chromium' && process.env.STAGE_RECORD)
    await p.screenshot({ path: 'reports/staged/01/free.png' })
  await p.mouse.move(450, 250)
  await p.mouse.down({ button: 'middle' })
  await p.mouse.move(560, 280)
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  await p.mouse.move(850, 450)
  await p.mouse.up({ button: 'middle' })
  await p.waitForSelector('main[data-phase=idle]')
  expect(Number(await main.getAttribute('data-origin'))).toBeCloseTo(Number(origin) + 110)
  expect(Number(await main.getAttribute('data-coins'))).toBeGreaterThan(0)
  await p.keyboard.press('r')
  await expect(main).toHaveAttribute('data-camera', 'auto')
})
test('01.02 触控取消停止平移，锁定目标不随镜头漂移', async ({ page: p, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP touch')
  await open(p, '&multi=1')
  await p.keyboard.press('k')
  const session = await p.context().newCDPSession(p)
  const send = (type: 'touchStart' | 'touchMove' | 'touchCancel', x?: number) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 280 }] : [] })
  await send('touchStart', 1000)
  await send('touchMove', 100)
  await send('touchCancel')
  await expect(p.locator('main')).toHaveAttribute('data-camera', 'free')
  await expect(p.locator('#root')).toHaveAttribute('data-keyboard', '0')
  await p.keyboard.down('Space')
  await p.waitForSelector('main[data-charge="1"]')
  await p.keyboard.up('Space')
})
