// Run against the matching production preview. Advance browser time only; all game input uses real controls.
import { chromium } from '@playwright/test'
import { execSync } from 'node:child_process'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chromium' })
const captureRewards = process.env.REV_REWARD
const film = process.env.HOME_FILM
const p = await browser.newPage({
  recordVideo:
    film || captureRewards ? { dir: 'test-results/film', size: { width: 1152, height: 720 } } : undefined,
  viewport: { width: 1440, height: 900 },
})
const errors = []
const url = process.env.BU_PREVIEW ?? 'http://127.0.0.1:5592/'
p.on('request', (req) => {
  if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== new URL(url).origin)
    errors.push('external ' + req.url())
})
p.on('pageerror', (e) => errors.push(e.message))
p.setDefaultTimeout(6500)
try {
  await p.addInitScript(() => {
    const original = performance.now.bind(performance)
    let offset = 0
    performance.now = () => original() + offset
    window.elapse = (ms) =>
      new Promise((resolve) => {
        offset += ms
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      })
  })
  await p.goto(url)
  const meta = (name) => p.locator('meta[name=' + name + ']').getAttribute('content')
  assert.equal(await meta('bu-head'), execSync('git rev-parse HEAD').toString().trim())
  assert.equal(await meta('build-upward'), 'BU-night-02:production')
  await p.waitForSelector('main[data-phase=idle]')
  const by = (id) => p.getByTestId(id)
  const advance = (ms) => p.evaluate((ms) => window.elapse(ms), ms)
  assert.equal(await by('crew').isDisabled(), true)
  assert.equal(await p.evaluate(() => !!window.__bu), false)
  const main = p.locator('main')
  if (film) {
    await p.screenshot({ path: film + '/home.jpg' })
    await p.keyboard.down('Space')
    await p.waitForSelector('main[data-charge="1"]')
    await p.keyboard.up('Space')
    await p.waitForFunction(() => document.querySelector('main').dataset.qte === 'true')
    await p.keyboard.press('Space')
    await p.waitForSelector('main[data-combo="1"]')
    await p.waitForSelector('main[data-phase=idle]')
    await by('upgrade-2').click()
    await by('upgrade-2').getByText('Lv.2', { exact: true }).waitFor()
    await p.screenshot({ path: film + '/upgrade.jpg' })
  }
  for (let i = 0; i < 150 && (await main.getAttribute('data-delivered')) === 'false'; i++) {
    const box = await by('lift').boundingBox()
    if (!box) throw Error('lift missing at ' + i)
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 150)
    await p.mouse.up()
    if (film && Number(await main.getAttribute('data-height')) >= 36)
      await p.waitForSelector('main[data-phase=idle]')
    else await advance(3500)
  }
  assert.equal(await main.getAttribute('data-delivered'), 'true')
  console.log('first', await main.getAttribute('data-flight'))
  const choice = p.locator('[data-testid^="choice-"]')
  await by('tear').click()
  await choice.first().waitFor()
  const offers = await choice.allTextContents()
  assert.equal(offers.length, 3)
  if (captureRewards || film) {
    await p.waitForTimeout(800)
    await p.screenshot({ path: (captureRewards || film) + '/offer.jpg' })
  }
  await p.reload()
  await by('tear').click()
  await choice.first().waitFor()
  assert.deepEqual(await choice.allTextContents(), offers)
  await choice.first().click()
  await p.reload()
  await p.waitForSelector('main[data-delivered=true]')
  assert.equal(await choice.count(), 0)
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('bu-main')))
  assert.equal((await stored()).rhythm.active.length, 1)
  assert.equal((await stored()).relicClaims.length, 1)
  await by('collection').click()
  if (film) await p.waitForTimeout(1050)
  await p.getByText('查看模型').click()
  if (film) await p.waitForTimeout(560)
  await p.getByLabel('右转').click()
  if (film) await p.waitForTimeout(600)
  await p.getByLabel('关闭图鉴').click()
  await p.reload()
  await p.getByText('图鉴 1/3').waitFor()
  assert.equal((await stored()).relicClaims[0].seen, true)
  await by('prize').click()
  if (film) {
    await p.waitForTimeout(720)
    await p.screenshot({ path: film + '/card.png' })
  }
  await by('prize').click()
  await by('prize').click()
  if (film) {
    await p.waitForSelector('main[data-service=true]')
    await p.waitForTimeout(740)
    await p.screenshot({ path: film + '/service.jpg' })
    assert.deepEqual(errors, [])

    console.log('home filmed')
  } else {
    // Use the first delivery's real proceeds before dispatching the crew.
    for (const index of [2, 2, 2, 1, 0]) await by('upgrade-' + index).click()
    assert.match(await by('upgrade-2').innerText(), /Lv\.4/)
    await p.locator('.skill-groups').getByText('收益').click()
    await by('upgrade-3').click()
    await by('upgrade-3').getByText('Lv.2', { exact: true }).waitFor()
    assert.match(await by('upgrade-3').innerText(), /Lv\.2/)
    await p.locator('.skill-groups').getByText('基础').click()
    await by('focus-1').click()
    await by('crew').click()
    for (let i = 0; i < 32 && !(await by('focus-2').isVisible()); i++) await advance(6000)
    await by('focus-2').click()
    await p.locator('.dispatch-control summary').click()
    await p.getByLabel('2队接班区域').selectOption('1')
    await p.reload()
    await p.waitForSelector('main[data-selected="2"]')
    await p.locator('.dispatch-control summary').click()
    assert.equal(await p.getByLabel('2队接班区域').inputValue(), '1')
    await p.locator('.dispatch-control summary').click()
    console.log('production price, regional dispatch and reload ok')
    await by('policy').click()
    for (let i = 0; i < 100 && !(await by('focus-6').isVisible()); i++) await advance(5000)
    await by('focus-6').click()
    await advance(800)
    await by('plan').click()
    for (let i = 0; i < 40 && (await main.getAttribute('data-auto')) === 'true'; i++) await advance(3000)
    assert.equal(await main.getAttribute('data-auto'), 'false')
    assert.equal(await main.getAttribute('data-delivered'), 'false')
    await by('crew').click()
    for (let i = 0; i < 100 && !(await stored()).sites.slice(0, 7).every((b) => b.delivered); i++)
      await advance(15000)
    for (const [i, b] of (await stored()).sites.entries()) {
      if (!b.pendingChoice) continue
      await by('focus-' + i).click()
      await p.getByText('放弃本次天赋', { exact: true }).click()
      await p.getByText('召回电梯', { exact: true }).first().waitFor()
    }
    await p.locator('.next-run').waitFor()
    await by('focus-6').click()
    await p.locator('summary').filter({ hasText: '自动投资' }).click()
    await p.getByLabel('保留金币').fill('500')
    await p.getByLabel('自动投资', { exact: true }).selectOption('0')
    await advance(100)
    assert.equal(await p.getByLabel('保留金币').inputValue(), '500')
    if (process.env.MECH_RECORD) await p.screenshot({ path: 'reports/staged/03/invest.png' })
    await p.getByLabel('自动投资', { exact: true }).selectOption('-1')
    await p.locator('summary').filter({ hasText: '自动投资' }).click()
    for (const [width, height] of [
      [1280, 720],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height })
      await advance(800)
      const rail = p.locator('.ledger')
      assert.equal(await rail.locator('section button').count(), 7)
      const overflow = await rail.evaluate((el) => el.scrollHeight - el.clientHeight)
      console.log(width, 'overflow', overflow)
      if (process.env.STAGE_RECORD) await p.screenshot({ path: 'reports/staged/01/all-' + width + '.png' })
      assert.equal(overflow, 0)
      await by('focus-6').click()
      await advance(800)
      assert.equal(await main.getAttribute('data-selected'), '6')
      assert.equal(await by('focus-0').isVisible(), true)
    }
    const shot = async (name) => {
      if (process.env.WORLD_RECORD) await p.screenshot({ path: 'reports/staged/02/' + name + '.png' })
      if (process.env.BU_RECORD) await p.screenshot({ path: 'reports/integration/' + name + '.png' })
    }
    await by('world').click()
    await advance(1000)
    await shot('completed')
    for (const i of [2, 4, 5, 6, 0]) {
      await p.locator('.map-site').nth(i).click()
      await advance(1000)
      await shot('region-' + i)
      assert.equal(await main.getAttribute('data-selected'), String(i))
      await by('world').click()
      await advance(1000)
    }
    if (process.env.VISIT) {
      const dir = process.env.VISIT_DIR || 'reports/staged/05'
      await p.evaluate(() => window.dispatchEvent(new Event('pagehide')))
      const storageState = await p.context().storageState()
      const fresh = await browser.newPage({
        storageState,
        viewport: { width: 1280, height: 720 },
        recordVideo: { dir: 'test-results/visit', size: { width: 1280, height: 720 } },
      })
      fresh.on('pageerror', (e) => errors.push(e.message))
      await fresh.goto(process.env.BU_PREVIEW)
      assert.equal(
        await fresh.locator('meta[name=bu-head]').getAttribute('content'),
        execSync('git rev-parse HEAD').toString().trim(),
      )
      const capture = async (name) => {
        await fresh.waitForTimeout(1000)
        await fresh.screenshot({ path: dir + '/' + name + '.png' })
      }
      for (const i of [0, 1, 2, 3, 4, 5, 6]) {
        await fresh.getByTestId('focus-' + i).click()
        await capture('visit' + i)
        assert.equal(await fresh.locator('main').getAttribute('data-selected'), String(i))
        if (i === 4) {
          await fresh.mouse.move(640, 320)
          await fresh.mouse.wheel(0, 480)
          await fresh.waitForTimeout(440)
          await fresh.mouse.down()
          await fresh.mouse.move(840, 450, { steps: 18 })
          await fresh.mouse.up()
          await capture('side')
          await fresh.keyboard.press('r')
          await fresh.waitForTimeout(800)
        }
      }
      await fresh.getByRole('button', { name: '选建', exact: true }).click()
      for (const id of [7, 8, 9]) {
        await fresh.getByTestId('focus-' + id).click()
        await capture('visit' + id)
        assert.equal(await fresh.locator('main').getAttribute('data-selected'), String(id))
        await fresh.keyboard.down('Space')
        await fresh.waitForSelector('main[data-charge="1"]')
        await fresh.keyboard.up('Space')
        await capture('launch' + id)
        await fresh.waitForSelector('main[data-phase=idle]')
      }
      await fresh.getByRole('button', { name: '主线', exact: true }).click()
      await fresh.getByTestId('focus-0').click()
      await fresh.setViewportSize({ width: 1440, height: 900 })
      await capture('wide')
      await fresh.setViewportSize({ width: 390, height: 844 })
      await capture('narrow')
      await fresh.close()
      await fresh.video().saveAs(dir + '/visit.webm')
    }
    assert.equal((await stored()).sites.length, 10)
    assert.ok((await stored()).sites.slice(7).every((b) => !b.delivered))
    await p.getByRole('button', { name: '选建', exact: true }).click()
    assert.equal(await p.locator('.ledger section button').count(), 3)
    await by('focus-7').click()
    await p.waitForSelector('main[data-selected="7"]')
    await p.getByRole('button', { name: '主线', exact: true }).click()
    await by('focus-6').click()
    console.log('seven buildings complete, paying debt')
    await p.locator('.debt').click()
    await p.reload()
    await p.waitForSelector('main[data-delivered=true]')
    await p.locator('.next-run').click()
    await p.locator('.prep button').first().click()
    await p.getByText('确认开启').click()
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('bu-main'))?.run === 2)
    await p.reload()
    await p.waitForSelector('main[data-phase=idle]')
    const save = await p.evaluate(() => JSON.parse(localStorage.getItem('bu-main')))
    for (let retry = 0; retry < 3; retry++) {
      await p.reload()
      await p.waitForSelector('main[data-phase=idle]')
      const restored = await stored()
      for (const key of ['run', 'coins', 'debt', 'equipment', 'collection', 'talentClaims', 'relicClaims', 'surprise'])
        assert.deepEqual(restored[key], save[key], 'reload drift: ' + key)
      assert.equal(restored.sites[0].topK.length, 20)
    }
    assert.equal(save.run, 2)
    assert.equal(save.debt.due, 0)
    assert.equal(save.debt.paid, save.debt.principal)
    assert.equal(save.equipment.length, 1)
    assert.deepEqual(save.equipment, ['helmet'])
    await p.keyboard.down('Space')
    await p.waitForSelector('main[data-charge="1"]')
    await p.keyboard.up('Space')
    await advance(3500)
    assert.equal(await main.getAttribute('data-height'), '9')
    assert.equal(save.debt.checkpoints.length, 5)
    assert.deepEqual(errors, [])
    console.log('production ok', save.run, save.equipment, save.debt)
  }
} catch (e) {
  console.error(e.message, errors, await p.locator('body').innerText())
  process.exitCode = 1
} finally {
  if (captureRewards || film) {
    await p.close()
    await p.video().saveAs(film ? film + '/home.webm' : captureRewards + '/production.webm')
  }
  await browser.close()
}
