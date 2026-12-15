import {expect,it} from 'vitest'
import {Feedback} from '../src/feedback'
import {Game} from '../src/core/game'
it('同一帧的金币仅在表现层合并，保持原账与逐层随机抽取',()=>{
 const feedback=new Feedback()
 let rolls=0
 const g=new Game(()=>{rolls++;return .5},1000000)
 g.onEvent=e=>feedback.push(e)
 g.begin();g.drag(1);g.release();g.tick(10)
 expect(rolls).toBe(1000000)
 expect(feedback.events.length).toBeLessThan(10)
 expect(feedback.events.filter(e=>e.kind==='coin').reduce((n,e)=>n+e.amount,0)).toBe(g.coins)
 expect(g.current.topK).toHaveLength(4)
})
