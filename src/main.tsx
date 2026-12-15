import {Hud} from './Hud'
import {Sound} from './audio'
import {createPrompt} from './prompt'
import {createRoot} from 'react-dom/client'
import {Feedback} from './feedback'
import {Game} from './core/game'
import {surface} from './surface'
import {DistrictCamera} from './camera'
import {bindInput} from './input'
import {scene} from './scene'
import './style.css'

const params=new URLSearchParams(location.search)
const stress=Number(params.get('stress'))
const seeds=[1,2].map(i=>i+Number(params.get('seed')))
const random=params.has('seed')?(i:number)=>((seeds[i]=Math.imul(seeds[i],1664525)+1013904223>>>0)/4294967296):undefined
const game=new Game(random,[36,1000,1000000].includes(stress)?stress:undefined)
if(params.get('share')==='0')game.landingShare=0
const camera=new DistrictCamera(),ui=surface(),root=createRoot(ui.hud)
const feedback=new Feedback(),events=feedback.events
game.onEvent=e=>feedback.push(e)
let disposed=false,cleanup=()=>{}
async function run(){
 const render=await scene(ui.world)
 if(disposed){render.destroy();return}
 let last=performance.now(),hudKey='',hud=0,raf=0
 let mode:'A'|'B'=params.get('feel')==='A'?'A':'B'
 function sync(){
   const t=performance.now(),dt=(t-last)/1000
   last=t
   if(!document.hidden)game.tick(dt)
   return dt
 }
 let v=camera.frame(game.current,innerWidth,innerHeight,0,0)
 const sound=new Sound()
 const prompt=createPrompt(ui.prompt,ui.base)
 ui.host.addEventListener('pointerdown',sound.unlock,true)
 ui.host.addEventListener('keydown',sound.unlock,true)
 function toggle(e:KeyboardEvent){
   if(e.code==='KeyF'&&e.shiftKey&&!e.repeat&&!(e.target instanceof HTMLInputElement)){
     mode=mode==='A'?'B':'A'
     console.info('手感方案',mode)
   }
 }
 window.addEventListener('keydown',toggle)
 const input=bindInput(ui.host,game,()=>v,sync)
 function frame(){
 const dt=sync(),{w,h}=ui.fit()
 const b=game.current
 const overview=game.view==='L2'
 camera.tick(dt,overview)
 const interactive=!overview&&!camera.moving
 const visible=interactive?[b]:game.buildings.filter(t=>t.unlocked)
 const frames=visible.map(t=>({id:t.spec.id,game:t,view:camera.frame(t,w,h,t.spec.id,game.selected)}))
 v=frames.find(f=>f.game===b)!.view
 sound.mode=mode
 sound.charge(b.phase==='drag'?b.charge:0)
 for(const e of events)if(overview||e.index===game.selected||e.kind==='upgrade'||e.kind==='delivery')sound.cue(e)
 render.draw(frames,dt,mode,events)
 feedback.clear()
 const {phase,charge,qteOpen,height,combo,y}=b
 const {coins}=game
 ui.position(v,interactive&&!b.auto&&!b.autoFlight&&(phase==='idle'||phase==='drag'),interactive&&qteOpen)
 prompt(b,v,interactive,mode)
 const data={phase,charge,qte:qteOpen,height,coins,combo,y,view:game.view,selected:game.selected,moving:camera.moving,auto:b.auto,delivered:b.delivered,mode}
 for(const [k,value] of Object.entries(data)){
  if(ui.main.dataset[k]!==String(value))ui.main.dataset[k]=String(value)
 }
 const next=[game.view,game.selected,camera.moving,coins,game.crew,...game.levels,...game.buildings.flatMap(t=>[t.progress,t.height,t.autoFlight,t.delivering,t.delivered,t.unlocked])].join()
 if(hudKey!==next){
   hudKey=next;hud++
   root.render(<Hud g={game} sound={sound} moving={camera.moving} navigate={i=>{
     if(camera.moving)return
     sync();input.cancel()
     if(i===null)game.overview()
     else game.select(i)
   }}/>)
 }
 raf=requestAnimationFrame(frame)
 }
 function resume(){last=performance.now()}
 document.addEventListener('visibilitychange',resume)
 frame()
 Object.assign(window,{__bu:{stats:()=>({...render.stats(),hud,visible:render.stats().towers})}})
 cleanup=()=>{
   document.removeEventListener('visibilitychange',resume)
   ui.host.removeEventListener('pointerdown',sound.unlock,true)
   ui.host.removeEventListener('keydown',sound.unlock,true)
   window.removeEventListener('keydown',toggle)
   sound.destroy()
   cancelAnimationFrame(raf);input.destroy();render.destroy();root.unmount()
 }
}
if(import.meta.hot)import.meta.hot.dispose(()=>{disposed=true;cleanup()})
run()
