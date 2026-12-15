import {test,expect} from '@playwright/test'
test('离开轿厢、超限保持、失焦与 resize、缩放后命中、静态复用',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto('/')
 const lift=page.getByTestId('lift'),game=page.getByTestId('game')
 await expect(game).toHaveAttribute('data-phase','idle')
 const stats=()=>page.evaluate(()=>(window as any).__bu.stats())
 for(const [w,h] of [[1440,900],[960,600],[720,450]]){
 await page.setViewportSize({width:w,height:h})
 await expect.poll(async()=>Math.abs(await lift.evaluate(e=>e.getBoundingClientRect().left+e.getBoundingClientRect().width/2)-w*.5275)).toBeLessThan(1)
 const box=(await lift.boundingBox())!
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
 await page.mouse.down()
 await page.mouse.move(10,h-2,{steps:6})
 await expect(game).toHaveAttribute('data-charge','1')
 await page.mouse.move(w+40,h+200)
 await expect(game).toHaveAttribute('data-charge','1')
 expect(await page.evaluate(()=>[window.scrollY,window.getSelection()?.toString()])).toEqual([0,''])
 if(w===1440)await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
 if(w===960)await page.setViewportSize({width:w-10,height:h-30})
 if(w>720)await expect(game).toHaveAttribute('data-phase','idle')
 const before=await stats()
 await page.mouse.up()
 if(w===720){
 await expect(game).toHaveAttribute('data-phase','up')
 await expect(game).toHaveAttribute('data-phase','idle')
 const after=await stats()
 expect(after.staticBuilds).toBe(before.staticBuilds)
 expect(after.hud-before.hud).toBeLessThan(30)
 expect(after.ranges).toBeLessThanOrEqual(4)
 }
 }
 expect(errors).toEqual([])
})
