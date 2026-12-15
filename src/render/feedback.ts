import { Container, Sprite, Text, Texture } from 'pixi.js'
import type { Cue,Frame } from '../scene'
import type {Materials} from './materials'
import { world } from '../core/world'

// A and B share events and transforms. All animation ages below are in seconds.
export const feel = {
  A:{coins:1,dust:2,pop:.43,speedLines:0,work:0.3,lift:16},
  B:{coins:3,dust:6,pop:.65,speedLines:4,work:1,lift:34}
}
type Effect = {
  node:Sprite|Text; age:number; life:number; x:number; floor:number; dy:number
  speedX:number; speedY:number; gravity:number; spin:boolean; size:number
}
const inactive=(node:Sprite|Text):Effect=>({
  node,age:0,life:0,x:0,floor:0,dy:0,speedX:0,speedY:0,gravity:0,spin:false,size:1
})

// 工人独立行为周期（纯表现层）。确定性随机：状态转移时才掷，帧内纯插值。
type WorkerState='idle'|'walk'|'carry'|'build'|'watch'|'rest'|'back'
type Worker={
  node:Sprite; seed:number; t:number; dur:number
  state:WorkerState; x:number; homeX:number; targetX:number
  freq:number; baseY:number; watch:number
}
// 与 site.ts 同款 LCG，不碰游戏经济随机流。
const makeRng=(seed:number)=>()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)

export class FeedbackLayer extends Container{
  private motes:Effect[]=[]
  private values:Effect[]=[]
  private sweep=0
  private flash=0
  private burst=0
  private side=-1
  private lastPay=0
  private counter=0
  private lineSprites=Array.from({length:6},()=>this.addChild(new Sprite(Texture.WHITE)))
  private ghosts:Effect[]=[]
  private rings:Effect[]=[]
  private crane=this.addChild(new Sprite())
  private crate=this.addChild(new Sprite())
  private crew:Worker[]=[]
  private goods=this.addChild(new Sprite())
  private marker=this.addChild(new Sprite())
  private cloudDrift=0
  constructor(private mat:Materials){
    super()
    this.crane.texture=mat.crane
    this.crate.texture=this.goods.texture=mat.pallet
    this.marker.texture=mat.cone
    for(const s of this.lineSprites){s.visible=false;s.tint=0xffdc74}
    // 每个工人独立种子 → 相位/时长/频率各不相同。
    for(let i=0;i<6;i++){
      const node=this.addChild(new Sprite(mat.worker))
      node.anchor.set(.5,1)
      const seed=917*(i+3)+41
      const rng=makeRng(seed)
      this.crew.push({
        node,seed,t:rng()*8,dur:2+rng()*3,
        state:'idle',x:0,homeX:0,targetX:0,
        freq:1.8+rng()*0.8,baseY:0,watch:0,
      })
    }
  }
  private slot(pool:Effect[],limit:number,isValue:boolean){
    const free=pool.find(e=>e.age>=e.life)
    if(free)return free
    if(pool.length>=limit)return pool.reduce((a,b)=>a.age/a.life>b.age/b.life?a:b)
    const node=isValue ? new Text({text:'',style:{fontFamily:'Arial, PingFang SC, sans-serif',fontWeight:'bold',
      fontSize:24,fill:0xffdf59,stroke:{color:0x282621,width:5,join:'round'}}}):new Sprite()
    node.anchor.set(.5)
    const s=inactive(this.addChild(node))
    pool.push(s)
    return s
  }
  private pop(text:string,x:number,floor:number,dy:number,size:number,life:number,color:number){
    const e=this.slot(this.values,9,true)
    Object.assign(e,{age:0,x,floor,dy,life,size,speedY:-39})
    const node=e.node as Text
    node.text=text
    node.style.fill=color
    node.visible=true
    return e
  }
  private spray(n:number,x:number,floor:number,y:number,coins:boolean,color:number){
    for(let i=0;i<n;i++){
      const e=this.slot(this.motes,28,false)
      const s=e.node as Sprite
      const direction=(i+this.counter)%2===0?1:-1
      s.texture=coins?this.mat.coin:Texture.WHITE
      s.tint=color
      s.visible=true
      Object.assign(e,{age:0,life:coins?.52:.29,x,floor,dy:y,speedX:direction*(32+21*i),
        speedY:-(coins?115:58)-23*(i%3),gravity:460,size:coins?14:5+(i%3),spin:coins})
    }
    this.counter++
  }
  // 冲击波：触底强度驱动的环。
  private shock(x:number,floor:number,strength:number,color:number){
    const e=this.slot(this.rings,3,false)
    const s=e.node as Sprite
    s.texture=Texture.WHITE
    s.tint=color
    s.visible=true
    Object.assign(e,{age:0,life:.22+strength*.1,x,floor,dy:0,speedX:0,speedY:0,gravity:0,spin:false,size:28*(0.4+strength)})
  }
  // 残影：实际速度驱动的轿厢矩形。
  private ghost(x:number,floor:number,dy:number){
    const e=this.slot(this.ghosts,6,false)
    const s=e.node as Sprite
    s.texture=Texture.WHITE
    s.tint=0x8a7f6a
    s.visible=true
    Object.assign(e,{age:0,life:.22,x,floor,dy,speedX:0,speedY:0,gravity:0,spin:false,size:1})
  }
  private respond(event:Cue,mode:'A'|'B'){
    const cfg=feel[mode]
    const {floor,amount,kind,source}=event
    if(kind==='launch')this.sweep=0
    // 电梯到达楼层：局部工人兴奋（仅 1-2 人，不全局同步）。
    if(kind==='coin'&&source==='floor'){
      const pick=Math.abs(Math.imul(floor|0,2654435761))%this.crew.length
      this.crew[pick].watch=1.2
      if(pick%2===0)this.crew[(pick+1)%this.crew.length].watch=.9
    }
    if(kind==='land'){
      // 冲击波与尘量由真实触底速度驱动（impact 为层/秒）。
      const strength=Math.min(1.2,.25+(event.impact??this.lastLaunch*20)*0.022)
      this.spray(Math.round(cfg.dust*strength),-.18,0,0,false,0xf7d597)
      this.spray(Math.round(cfg.dust*strength),.18,0,0,false,0xf7d597)
      this.shock(0,0,strength,0xf7d597)
    }
    if(kind==='combo'){
      const strength=Math.min(1.2,.6+amount*.08)
      this.spray(Math.round(cfg.dust*strength),-.18,0,0,false,0x62ffc9)
      this.spray(Math.round(cfg.dust*strength),.18,0,0,false,0x62ffc9)
      this.shock(0,0,strength,0x62ffc9)
    }
    if(kind==='apex'&&amount>0){
      this.flash=.46
      this.pop('↑ '+amount+'F',.397,floor,-55,mode==='B'?26:20,cfg.pop+.16,0xffefac)
      this.spray(cfg.dust,.35,floor,-20,false,0xffc936)
    }
    if(kind==='delivery'){
      for(const x of [-.33,.33])this.spray(cfg.dust*2,x,floor,-17,false,0xffe786)
    }
    if(kind==='coin'){
      if(source==='floor'&&this.burst>0){
        const e=this.lastFloor
        if(e&&e.age<e.life){
          this.lastPay+=amount
          e.floor=floor
          ;(e.node as Text).text='+'+this.lastPay
          return
        }
      }
      if(source==='floor')this.side*=-1
      const x=source==='landing'?-.34:source==='combo'?.34:source==='delivery'?0:source==='operation'?.3:this.side*.30
      const dy=source==='floor'?-12:source==='delivery'?-130:-35
      if(source==='floor'){
        this.burst=.096
        this.lastPay=amount
        this.lastFloor=this.pop('+'+amount,x,floor,dy,23,cfg.pop,0xffdf59)
      }else{
        this.pop('+'+amount,x,floor,dy,28,.79,source==='combo'?0x70ffcf:0xffdf59)
      }
      this.spray(cfg.coins,x+(x<0?-.093:.093),floor,dy,true,0xffffff)
    }
  }
  private lastFloor?:Effect
  private lastLaunch=0
  step(frame:Frame,dt:number,mode:'A'|'B',events:readonly Cue[],changed:boolean){
    const {game:g,view:v}=frame
    const cfg=feel[mode]
    this.burst-=dt
    let dirty=changed||this.flash>0
    this.flash=Math.max(0,this.flash-dt)
    for(const e of events)if(e.index===frame.id){
      if(e.kind==='launch')this.lastLaunch=g.motion.charge
      this.respond(e,mode);dirty=true
    }
    this.sweep+=dt
    const w=v.width
    // 世界单位：1 单位 = 1 层高 × 镜头比例 s。所有表现物随镜头等比缩放。
    const u=v.floor/100
    const b=v.ground
    const top=b-Math.max(g.y,g.height)*v.floor
    for(const pool of [this.values,this.motes]){
      for(const e of pool){
        if(!e.node.visible)continue
        dirty=true
        const t=e.age,ratio=t/e.life
        if(ratio>=1){e.node.visible=false;continue}
        e.age+=dt
        e.node.position.set(w*e.x+u*t*e.speedX,Math.max(16,b-e.floor*v.floor+u*(e.dy+e.speedY*t+e.gravity*t*t*.5)))
        e.node.alpha=Math.min(1,(1-ratio)*3.8)
        const size=e.size*(pool===this.values?Math.max(.68,u):u)
        if(e.node instanceof Text)e.node.scale.set(size/24*(1+Math.sin(Math.min(ratio*4,1)*Math.PI)*.14))
        else e.node.setSize(e.spin?size*(.22+.78*Math.abs(Math.cos(t*13))):size,size)
      }
    }
    // 冲击波环扩散。
    for(const e of this.rings){
      if(!e.node.visible)continue
      dirty=true
      const ratio=e.age/e.life
      if(ratio>=1){e.node.visible=false;continue}
      e.age+=dt
      const r=e.size*(1+ratio*3)*u*4
      e.node.position.set(w*e.x,b-2)
      e.node.alpha=.5*(1-ratio)
      e.node.setSize(r,r*.36)
    }
    // 残影淡出。
    for(const e of this.ghosts){
      if(!e.node.visible)continue
      dirty=true
      const ratio=e.age/e.life
      if(ratio>=1){e.node.visible=false;continue}
      e.age+=dt
      e.node.position.set(w*e.x,b-e.floor*v.floor+e.dy)
      e.node.alpha=.28*(1-ratio)
      e.node.setSize(v.cab*.9,v.ch*.85)
    }
    // 速度线：由实际速度驱动（世界速度→屏幕速度），低速隐、顶点自然减弱。
    const motion=g.motion
    const screenSpeed=Math.abs(motion.speed)*v.floor // px/s
    const norm=Math.min(1,screenSpeed/2600)
    const lineCount=Math.round(Math.min(6,screenSpeed/420*cfg.speedLines/2))
    const moving=motion.speed!==0&&(g.phase==='up'||g.phase==='down')
    for(let i=0;i<6;i++){
      const s=this.lineSprites[i]
      s.visible=moving&&i<lineCount&&screenSpeed>350
      if(!s.visible)continue
      dirty=true
      const dir=motion.speed>0?1:-1
      const y=dir===1?v.bottom:v.bottom-v.ch
      const gap=w*(.06+.03*(i%2))
      const len=Math.min((20+i*11)*u*(0.5+norm*1.6)*(1+screenSpeed/2200),dir===1?Math.max(0,b-y):Math.max(0,y-top+v.ch))
      s.alpha=.2+norm*.35
      s.position.set(i%2?-gap:gap,dir===1?y-len*.35:y-len*.65)
      s.setSize(2*u*(1+norm),Math.max(0,len))
    }
    // 起重机：独立缓慢搬运（~48s 周期），与电梯无关。
    const craneSwing=Math.sin(this.sweep*0.13)
    this.crane.visible=!g.delivered
    this.crane.position.set(-w*.55+craneSwing*w*.04,top-78*u)
    this.crane.setSize(w*.31,74*u)
    this.crate.position.set(-w*.327+craneSwing*w*.05,top-(24+this.flash*4)*u+Math.sin(this.sweep*0.7)*2*u)
    this.crate.setSize(44*u,22*u)
    // 工人独立行为周期：状态机 + 确定性随机，不受电梯启停控制。
    const crewVisible=!g.delivered
    for(let i=0;i<this.crew.length;i++){
      const wk=this.crew[i]
      wk.node.visible=crewVisible
      if(!crewVisible)continue
      dirty=true
      wk.t+=dt
      const rng=makeRng(wk.seed+Math.floor(wk.t/wk.dur))
      // 状态转移。
      if(wk.t>=wk.dur){
        wk.t=0
        wk.dur=1.8+rng()*3.2
        const pick=rng()
        wk.state=pick<.24?'walk':pick<.46?'build':pick<.6?'carry':pick<.72?'watch':pick<.84?'idle':pick<.94?'rest':'back'
        if(wk.state==='walk'||wk.state==='back'){
          wk.homeX=wk.x
          wk.targetX=(rng()-.5)*w*.42
          if(wk.state==='back')wk.targetX=(i-2.5)*w*.13
        }
      }
      // 电梯到达楼层触发局部施工兴奋（只影响自己，且延续当前动作）。
      if(wk.watch>0){wk.watch-=dt;if(wk.watch<=0&&wk.state==='idle')wk.state='build'}
      // 姿态应用。
      let height=35*u,rot=0,liftPx=0
      const phase=wk.t/wk.dur
      switch(wk.state){
        case 'walk':
        case 'back':{
          const k=Math.sin(Math.min(1,phase*1.2)*Math.PI)
          wk.x=wk.homeX+(wk.targetX-wk.homeX)*k
          liftPx=Math.abs(Math.sin(wk.t*7+wk.seed))*.14
          height=36*u
          break
        }
        case 'build':
          rot=Math.sin(wk.t*wk.freq*6.28+wk.seed)*.12*cfg.work
          height=(35-Math.abs(Math.sin(wk.t*wk.freq*6.28+wk.seed)*4))*u
          liftPx=Math.abs(Math.sin(wk.t*wk.freq*6.28+wk.seed))*.1
          break
        case 'carry':
          liftPx=.1+Math.sin(wk.t*3+wk.seed)*.05
          height=33*u
          break
        case 'watch':
          rot=-.08
          height=36*u
          break
        case 'rest':
          height=32*u
          liftPx=-.06
          break
        default:
          height=35*u
      }
      wk.node.position.set(w*.5+wk.x,b-4*u-liftPx*30*u)
      // 电梯到达兴奋：举臂 + 放大，可与其他动作叠加，1.2s 内衰减。
      if(wk.watch>0){
        const excite=Math.min(1,wk.watch/1.2)
        wk.node.rotation=rot-.22*excite
        wk.node.setSize(26*u,height*(1+.12*excite))
        wk.node.alpha=1
      }else{
        wk.node.rotation=rot
        wk.node.setSize(26*u,height)
        wk.node.alpha=1
      }
    }
    // 地面物资：货物堆放随云影轻微变化（自主活动）。
    this.cloudDrift=(this.cloudDrift+dt*4)%(w+200)
    this.goods.visible=this.marker.visible=!g.delivered
    this.goods.position.set(w*.65,b-34*u)
    this.goods.setSize(67*u,34*u)
    this.marker.position.set(-w*.63,b-29*u)
    this.marker.setSize(24*u,29*u)
    return dirty
  }
}
