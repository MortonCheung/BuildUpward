import {it,expect} from 'vitest'
import {Game} from '../src/core/game'
function fire(g:Game){expect(g.begin()).toBe(true);g.drag(1);g.release()}
it('A01 双窗口端点',()=>{
 for(const ms of [-500,-301,-300,-101,-100,0,100,101,180,181]){
 const g=new Game();fire(g);g.tick(g.current.flightSeconds+ms/1000)
 const b=Game.restore(g.checkpoint()).current
 expect(b.tryTap()).toBe(ms< -300||ms>180?'outside':ms< -100?'early':ms<=100?'accepted':'late')
 if(ms>180)expect(b.begin()).toBe(true)
 }
})
it('A03 逆序发放及在途恢复守恒',()=>{
 for(const work of [1,2,3,4]){
 const sums=[0,.35,1].map(share=>{
 const g=new Game(undefined,undefined,23);g.levels[2]=work;g.landingShare=share;fire(g)
 g.tick(g.current.profile!.upTime+.35)
 const copy=Game.restore(g.checkpoint());const floors:number[]=[]
 copy.onEvent=e=>{if(e.source==='descent')floors.push(e.floor)}
 copy.tick(2);g.tick(2)
 expect(copy.coins).toBe(g.coins)
 expect(floors).toEqual([...floors].sort((a,b)=>b-a))
 return g.coins
 });expect(new Set(sums).size).toBe(1)
 }
})
it('A04 两楼独立停站与分步一致',()=>{
 const run=(step:number)=>{
 const g=new Game(undefined,undefined,41)
 for(const b of g.buildings){b.delivered=true;b.litCount=b.spec.floors;b.topK.fill(b.spec.floors)}
 const logs=[[],[]] as string[][]
 g.onEvent=e=>{if(e.source==='operation')logs[e.index].push(e.floor+'@'+e.at!.toFixed(5))}
 for(let i=0;i<120/step;i++)g.tick(step)
 expect(logs[0].length).toBeGreaterThan(10);expect(logs[0]).not.toEqual(logs[1])
 if(step===120)console.log("station counts",logs.map(x=>x.length));return logs
 }
 expect(run(1/60)).toEqual(run(120));expect(run(1/144)).toEqual(run(120))
})
it('B01 全完工零余额可免费接管且不依赖判定或运营',()=>{
 const g=new Game(undefined,36,14);g.assign(0);g.tick(40)
 const b=g.current;b.requestBase();g.tick(6);g.coins=0
 const copy=Game.restore(g.checkpoint());expect(copy.canActivelyProgress()).toBe(true)
 fire(copy);copy.tick(copy.current.flightSeconds)
 expect(copy.coins).toBe(1)
})
it('B02 债务按节点结转且无时间催收',()=>{
 const g=new Game();g.coins=600;g.debt.mark(1,0);g.debt.mark(1,0)
 expect(g.repay()).toBe(true);expect(g.coins).toBe(0)
 const b=Game.restore(g.checkpoint());b.tick(500);b.debt.mark(1,0)
 expect(b.debt.due).toBe(400);fire(b);b.tick(3);expect(b.coins).toBeGreaterThan(0)
 b.coins=9400;expect(b.repay(9400)).toBe(true);b.debt.mark(2,1);expect(b.debt.outstanding).toBe(0)
})
it('B03 正常双楼结束、准备恢复、锁定装备',()=>{
 const g=new Game()
 for(const i of [0,1]){g.assign(i);g.tick(400)}
 expect(g.equip(['helmet'])).toBe(false);expect(g.prepare()).toBe(true)
 g.equip(['helmet']);const copy=Game.restore(g.checkpoint());const next=copy.nextRun()!
 expect(next.current.maxHeight).toBe(9);expect(next.run).toBe(2);expect(next.coins).toBe(0)
 expect(next.equip([])).toBe(false);expect(copy.nextRun()).toBeUndefined()
})
it('B04 正常零余额五阶段无队伍不升级，返回并结转',()=>{
 const g=new Game(undefined,undefined,41,'world',false)
 expect(g.select(6)).toBe(false)
 for(const b of g.buildings){
 expect(g.select(b.spec.id)).toBe(true)
 for(let n=0;n<120&&!b.delivered;n++){fire(g);g.tick(2.5)}
 expect(b.delivered).toBe(true)
 }
 expect(g.milestones.length).toBe(5);expect(g.debt.checkpoints.length).toBe(5)
 const c=Game.restore(g.checkpoint());expect(c.select(0)).toBe(true);expect(c.prepare()).toBe(true)
 expect(c.nextRun()?.buildings.length).toBe(7)
})
it('B07 承诺和领取均可恢复',()=>{
 const g=new Game(undefined,undefined,41)
 expect(g.openPrize()).toBe(false)
 g.surprise.earn(0,1)
 const c=Game.restore(g.checkpoint())
 g.openPrize();c.openPrize();expect(c.surprise).toEqual(g.surprise)
 const locked=Game.restore(c.checkpoint());locked.openPrize()
 const paid=Game.restore(locked.checkpoint());paid.openPrize()
 expect(paid.coins).toBeGreaterThan(0);expect(paid.coins).toBe(locked.coins);expect(paid.surprise.pending).toBe(3)
})
