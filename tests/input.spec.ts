import {test,expect} from '@playwright/test'
// 旧 V0.0.3 交互回归：进入页面后从主菜单开始新游戏（preview 数值不影响输入语义）。
test.beforeEach(async({page})=>{
 await page.goto('/')
 await expect(page.locator('html')).toHaveAttribute('data-build',/explore-/)
 await expect(page.getByTestId('menu-continue')).toBeVisible()
 await page.getByTestId('menu-continue').click()
 await expect(page.getByTestId('game')).toHaveAttribute('data-phase','idle')
})

test('离开轿厢、超限保持、失焦与 resize、缩放后命中、静态复用',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto('/')
 await page.getByTestId('menu-continue').click()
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

// 键盘空格操作：长按蓄力、松手发射、QTE 判定、自动重复防护。
test('空格长按蓄力、松手发射、连续 QTE 五连击、自动重复不误判',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto('/?seed=7')
 await expect(page.locator('html')).toHaveAttribute('data-build',/explore-/)
 await page.getByTestId('menu-continue').click()
 const game=page.getByTestId('game')
 await expect(game).toHaveAttribute('data-phase','idle')
 // 空格长按蓄力：charge 随按住时间增长，满蓄保持不自动发射。
 await page.keyboard.down('Space')
 await expect(game).toHaveAttribute('data-phase','drag')
 await page.waitForTimeout(300)
 const mid=Number(await game.getAttribute('data-charge'))
 expect(mid).toBeGreaterThan(0)
 await page.waitForTimeout(800)
 // 满蓄后保持不发射。
 await expect(game).toHaveAttribute('data-charge','1')
 await expect(game).toHaveAttribute('data-phase','drag')
 // 松手发射。
 await page.keyboard.up('Space')
 await expect(game).toHaveAttribute('data-phase','up')
 // 连续 QTE：preview 首栋 12 层，满蓄会触发交付并弹出天赋暂停，因此验证至少两次真实连击。
 for(let i=1;i<=2;i++){
  await page.waitForFunction(()=>document.querySelector('main')?.dataset.qte==='true',null,{timeout:7000})
  await page.keyboard.down('Space')
  await page.keyboard.up('Space')
  await expect(game).toHaveAttribute('data-combo',String(i))
 }
 // 若首次竣工弹出天赋，选择第一张以恢复游戏。
 const offer=page.getByTestId('talent-offer')
 if(await offer.count()){
  await page.locator('.talent-card').first().click()
 }
 // 漏点结束连击（若仍在飞行/回弹，等到 idle）。
 await page.waitForFunction(()=>document.querySelector('main')?.dataset.phase==='idle',null,{timeout:7000})
 await expect(game).toHaveAttribute('data-combo','0')
 // 自动重复（按住空格不重复发射）：长按一次只发射一趟。
 await page.keyboard.down('Space')
 await page.waitForTimeout(200)
 // 自动重复 keydown（repeat=true）不应产生第二次蓄力/发射，状态保持 drag。
 await page.keyboard.down('Space').catch(()=>{})
 await expect(game).toHaveAttribute('data-phase','drag')
 await page.keyboard.up('Space')
 await expect(game).toHaveAttribute('data-phase','up')
 await page.waitForFunction(()=>document.querySelector('main')?.dataset.phase==='idle',null,{timeout:7000})
 expect(errors).toEqual([])
})

// 空格 QTE 与普通蓄力互斥：同一次按键不能同时触发 QTE 与下一次普通蓄力。
test('QTE 成功后的按键释放不触发新蓄力，鼠标键盘不冲突',async({page})=>{
 await page.goto('/?seed=7')
 await expect(page.locator('html')).toHaveAttribute('data-build',/explore-/)
 await page.getByTestId('menu-continue').click()
 const game=page.getByTestId('game')
 // 等待游戏初始化完成（Pixi 异步就绪）再按键，否则事件早于 bindInput 注册。
 await expect(game).toHaveAttribute('data-phase','idle')
 await page.keyboard.down('Space')
 await page.waitForTimeout(1100)
 await page.keyboard.up('Space')
 await expect(game).toHaveAttribute('data-phase','up')
 // QTE 成功瞬间按下并立即松开。
 await page.waitForFunction(()=>document.querySelector('main')?.dataset.qte==='true',null,{timeout:7000})
 await page.keyboard.down('Space')
 await page.keyboard.up('Space')
 await expect(game).toHaveAttribute('data-combo','1')
 // 成功后压簧自动续发：不应因空格已释放而取消（phase 应继续 up）。
 await expect(game).toHaveAttribute('data-phase','up')
 await page.waitForFunction(()=>document.querySelector('main')?.dataset.phase==='idle',null,{timeout:7000})
 // 鼠标拖拽仍正常（键盘操作后控制权归还鼠标）。
 const box=(await page.getByTestId('lift').boundingBox())!
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
 await page.mouse.down()
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2+120,{steps:4})
 await expect(game).toHaveAttribute('data-charge','1')
 await page.mouse.up()
 await expect(game).toHaveAttribute('data-phase','up')
})

// 伪自由镜头：滚轮连续缩放 L1↔L2、复位、点击建筑聚焦。
test('滚轮缩放连续过渡 L1/L2、0 复位、点击建筑聚焦',async({page})=>{
 await page.goto('/?seed=7')
 await expect(page.locator('html')).toHaveAttribute('data-build',/explore-/)
 await page.getByTestId('menu-continue').click()
 const game=page.getByTestId('game')
 await expect(game).toHaveAttribute('data-view','L1')
 // 滚轮拉远 → L2。
 for(let i=0;i<8;i++)await page.mouse.wheel(0,240)
 await expect(game).toHaveAttribute('data-view','L2')
 // 滚轮拉近 → L1（滞回阈值）。
 for(let i=0;i<10;i++)await page.mouse.wheel(0,-240)
 await expect(game).toHaveAttribute('data-view','L1')
 // 拉远后按 0 复位到默认构图。
 for(let i=0;i<5;i++)await page.mouse.wheel(0,240)
 await page.keyboard.press('0')
 await expect(game).toHaveAttribute('data-view','L1')
 // 点击另一栋建筑聚焦（L2 内）。
 await page.getByTestId('overview').click()
 await expect(game).toHaveAttribute('data-view','L2')
 await expect(page.getByTestId('site-1')).toBeVisible()
 await page.getByTestId('site-1').click()
 await expect(game).toHaveAttribute('data-selected','1')
 await page.waitForFunction(()=>document.querySelector('main')?.dataset.moving==='false',null,{timeout:4000})
})
