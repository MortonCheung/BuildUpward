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
