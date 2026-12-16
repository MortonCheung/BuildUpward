import {test,expect,type Page} from '@playwright/test'
import {execSync} from 'node:child_process'
async function openGame(p:Page,q=''){
 await p.goto('/?seed=41&'+q)
 await expect(p.locator('meta[name=build-upward]')).toHaveAttribute('content','BU-night-02:'+process.cwd())
 await expect(p.locator('meta[name=bu-head]')).toHaveAttribute('content',execSync('git rev-parse HEAD').toString().trim())
 await p.waitForSelector('main[data-phase=idle]')
}
async function launch(p:Page){
 await p.keyboard.down('Space');await p.waitForSelector('main[data-charge="1"]');await p.keyboard.up('Space')
 await p.waitForSelector('main[data-phase=up]')
}
test('双尺度实录',async({browser,browserName})=>{
 const context=await browser.newContext({viewport:{width:1280,height:760},recordVideo:{dir:'test-results/movie',size:{width:1280,height:760}}})
 const p=await context.newPage()
 for(const q of ['', 'stress=48','stress=48&speed=10']){
 await openGame(p,q);await launch(p);await p.waitForSelector('main[data-phase=idle]')
 }
 await context.close()
 if(browserName==='chromium')await p.video()!.saveAs('reports/fix/motion.webm')
})
