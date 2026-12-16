import {test,expect} from '@playwright/test'
import {execSync} from 'node:child_process'
test.beforeEach(async({page})=>{
 await page.goto('/?seed=41')
 for(const [name,value] of [['bu-head',execSync('git rev-parse HEAD').toString().trim()],['build-upward','BU-night-02:'+process.cwd()]])await expect(page.locator('meta[name='+name+']')).toHaveAttribute('content',value)
 await page.waitForSelector('main[data-phase=idle]')
})
test('A02 空弹簧',async({page:p,browserName})=>{
 await p.keyboard.down('Space');await p.waitForTimeout(600);await p.keyboard.up('Space')
 await p.waitForSelector('main[data-phase=up]')
 await p.keyboard.down('Space');await p.waitForTimeout(600)
 await expect(p.locator('main')).toHaveAttribute('data-spring','1')
 if(browserName==='chromium')await p.screenshot({path:'reports/integration/spring.png'})
 await p.waitForSelector('main[data-phase=idle]');await p.keyboard.up('Space')
 await expect(p.locator('main')).toHaveAttribute('data-flight','1')
})
test('A05 双高度回弹',async({browser,browserName})=>{
 const c=await browser.newContext({recordVideo:{dir:'test-results/movie'}})
 const p=await c.newPage()
 for(const n of [9,48]){
 await p.goto('/?stress='+n);await p.waitForSelector('main[data-phase=idle]')
 await p.keyboard.down('Space');await p.waitForTimeout(n===9?250:600);await p.keyboard.up('Space')
 await p.waitForFunction(()=>document.querySelector('main')?.dataset.qte==='true')
 await p.keyboard.press('Space');await p.waitForSelector('main[data-flight="2"]')
 await p.waitForTimeout(1150)
 }
 await c.close()
 if(browserName==='chromium'&&process.env.BU_RECORD)await p.video()!.saveAs('reports/integration/beam.webm')
})
test('B04 世界视角',async({page:p,browserName})=>{
 await p.getByTestId('world').click();await p.waitForTimeout(700)
 await expect(p.locator('.map-site')).toHaveCount(7)
 if(browserName==='chromium')await p.screenshot({path:'reports/integration/world.png'})
 await p.locator('.map-site').nth(1).click()
 await expect(p.locator('main')).toHaveAttribute('data-selected','1')
})
test('B06 筛选不切换操作对象',async({page:p})=>{
 await p.getByTestId('crew').click()
 await p.getByTestId('directory').click()
 await p.getByRole('button',{name:'自动',exact:true}).click()
 await expect(p.getByTestId('focus-0')).toBeVisible()
 await expect(p.getByTestId('focus-1')).toHaveCount(0)
 await p.getByRole('button',{name:'全部',exact:true}).click()
 await p.getByTestId('focus-1').click()
 await expect(p.locator('main')).toHaveAttribute('data-selected','1')
})
