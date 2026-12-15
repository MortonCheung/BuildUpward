import { skyline, earth } from './render/site'
import {Application,Container,Sprite,TilingSprite} from 'pixi.js'
import type { View } from './camera'
import {paint} from './render/brush'
import {materials} from './render/materials'
import {Tower} from './render/tower'
import type { MotionState } from './core/motion'

export type Frame={
  id:number
  game:{
    topK:readonly number[]
    height:number
    y:number
    phase:string
    charge:number
    qteOpen:boolean
    motion:MotionState
    delivering?:boolean
    delivered?:boolean
    auto?:boolean
    autoFlight?:boolean
  }
  view:View
  stage?:number
}
export type Cue={kind:string,index:number,floor:number,amount:number,source?:string,impact?:number}
function objects(o:Container):number{
  return 1+o.children.reduce((n,s)=>n+objects(s),0)
}
const resolution=(w:number,h:number)=>Math.min(window.devicePixelRatio,1.5,Math.sqrt(2_500_000/(w*h)))
export async function scene(host:HTMLElement){
  const app=new Application()
  await app.init({width:innerWidth,height:innerHeight,autoStart:false,autoDensity:true,
    background:0xf6f3ea,resolution:resolution(innerWidth,innerHeight),antialias:false,preference:'webgl'})
  host.appendChild(app.canvas)
  const mat=materials()
  const terrain=earth(), atmosphere=skyline()
  // 云层与远景用 TilingSprite 缓慢漂移，世界自主活动的一部分（视差）。
  const sky=app.stage.addChild(new TilingSprite({texture:atmosphere}))
  const sun=paint(160,160,c=>{c.fillStyle='#fffdf1';c.beginPath();c.arc(80,80,79,0,Math.PI*2);c.fill()})
  const disk=app.stage.addChild(new Sprite(sun))
  disk.anchor.set(.5)
  const ground=app.stage.addChild(new TilingSprite({texture:terrain}))
  const textures=[...Object.values(mat).flat(),terrain,atmosphere,sun]
  const towers=new Map<number,Tower>()
  const counts={renders:0,rangeUpdates:0,staticBuilds:0}
  let viewport='',disposed=false,drift=0,stageKey=-1
  function draw(frames:readonly Frame[],dt:number,mode:'A'|'B'='B',events:readonly Cue[]=[]){
    if(!frames.length||disposed)return
    const {w,h,ground:b}=frames[0].view
    const stage=frames[0].stage??0
    if(stage!==stageKey){
      stageKey=stage
      // 阶段环境占位色：只换天空/地面色调，不做正式美术；月面与深空明显变暗。
      const palettes=[
        {sky:0xf6f3ea,haze:0xffffff,ground:0xffffff},
        {sky:0xeaf1f2,haze:0xdfe9ea,ground:0xc9d2cf},
        {sky:0xeef4f7,haze:0xe6eef1,ground:0xdde4e2},
        {sky:0x202637,haze:0x8b9bb8,ground:0x6a7080},
        {sky:0x12162a,haze:0x6f7ba6,ground:0x4c4666},
      ]
      const p=palettes[stage]??palettes[0]
      app.renderer.background.color=p.sky
      sky.tint=p.haze
      ground.tint=p.ground
    }
    const d=resolution(w,h)
    const signature=[w,h,b,d].join('/')
    let dirty=signature!==viewport
    if(dirty){
      viewport=signature
      if(w!==app.screen.width||h!==app.screen.height||d!==app.renderer.resolution)
        app.renderer.resize(w,h,d)
      sky.setSize(w,b);ground.y=b
      sky.tileScale.set(w/atmosphere.width,b/atmosphere.height)
      ground.tileScale.set(w/terrain.width,(h-b)/terrain.height)
      const diameter=Math.min(w*.099,h*.16)
      disk.position.set(.312*w,b*.405);disk.setSize(diameter,diameter)
      ground.setSize(w,h-b)
      counts.staticBuilds++
    }
    // 云层/远景漂移：低频脏标记（~4Hz），保持静态/动态渲染分离的性能优化。
    drift+=dt
    if(drift>0.24){
      sky.tilePosition.x-=drift*2.2
      ground.tilePosition.x-=drift*6
      drift=0
      dirty=true
    }
    // Each tower owns its nodes and text styles. Only the renderer owns shared tiles.
    for(const [id,t] of towers){
      if(!frames.some(f=>f.id===id)){
        t.destroy({children:true,style:true})
        towers.delete(id)
        dirty=true
      }
    }
    for(const frame of frames){
      let tower=towers.get(frame.id)
      if(!tower){
        tower=app.stage.addChild(new Tower(mat))
        towers.set(frame.id,tower)
      }
      if(tower.updateFrame(frame,counts,frames.length>1,dt,mode,events))dirty=true
    }
    if(dirty){
      app.render()
      counts.renders++
    }
  }
  return {draw,
    stats:()=>({...counts,objects:objects(app.stage),ranges:[...towers.values()].reduce((n,t)=>n+t.ranges,0),
      resolution:app.renderer.resolution,textures:textures.length,towers:towers.size}),
    destroy:()=>{
      if(disposed)return
      disposed=true
      app.destroy(true,{children:true,style:true})
      towers.clear()
      for(const tex of textures)tex.destroy(true)
    }}
}
