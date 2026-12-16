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
