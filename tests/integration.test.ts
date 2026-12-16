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
