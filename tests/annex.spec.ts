import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
test('R06.01 选建站手动施工、区域切换与派工', async ({ browser, browserName, baseURL }) => {
  const dir = process.env.ANNEX_FILM
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    recordVideo: dir ? { dir: 'test-results/annex', size: { width: 960, height: 600 } } : undefined,
  })
  const p = await ctx.newPage()
  const main = p.locator('main'),
    by = (k: string) => p.getByTestId(k)
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  try {
    await p.goto('/?lab=1&seed=41&stage=5')
    await expect(p.locator('meta[name=bu-head]')).toHaveAttribute(
      'content',
      execSync('git rev-parse HEAD').toString().trim(),
    )
    await expect(p.locator('meta[name=build-upward]')).toHaveAttribute(
      'content',
      'BU-night-02:' + process.cwd(),
    )
    await p.getByRole('button', { name: '选建', exact: true }).click()
    for (const id of [7, 8, 9]) {
      await by('focus-' + id).click()
      await expect(main).toHaveAttribute('data-selected', String(id))
      await p.waitForTimeout(600)
      await expect(main).toHaveAttribute('data-flight', '0')
      if (id === 7) await by('crew').click()
      else {
        await p.keyboard.down('Space')
        await expect(main).toHaveAttribute('data-charge', '1')
        await p.keyboard.up('Space')
      }
      await expect(main).toHaveAttribute('data-flight', '1')
      await p.waitForTimeout(590)
      if (dir) await p.screenshot({ path: dir + '/' + browserName + id + '.jpg' })
      await by('overview').click()
      await p.waitForTimeout(650)
      await expect(by('site-' + id)).toBeEnabled()
      const left = (await by('site-' + id).boundingBox())!.x
      const other = (await by('site-' + (id - 3)).boundingBox())!.x
      expect(left < other).toBe(id === 8)
      await by('site-' + id).click()
    }
    await by('focus-7').click()
    await expect(main).toHaveAttribute('data-auto', 'true')
    await expect(main).not.toHaveAttribute('data-height', '0')
    expect(errors).toEqual([])
  } finally {
    await ctx.close()
    if (dir) await p.video()!.saveAs(dir + '/' + browserName + '.webm')
  }
})
