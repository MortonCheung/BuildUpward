import { Container, Sprite, Text, Texture } from 'pixi.js'
import type { Cue,Frame } from '../scene'
import type {Materials} from './materials'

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
export class FeedbackLayer extends Container{
  private motes:Effect[]=[]
  private values:Effect[]=[]
  private sweep=0
  private flash=0
  private burst=0
  private side=-1
  private lastPay=0
  private counter=0
  private lineSprites=Array.from({length:4},()=>this.addChild(new Sprite(Texture.WHITE)))
  private crane=this.addChild(new Sprite())
  private runner=this.addChild(new Sprite())
  private crate=this.addChild(new Sprite())
  private crew=this.addChild(new Sprite())
  private goods=this.addChild(new Sprite())
  private marker=this.addChild(new Sprite())
  constructor(private mat:Materials){
    super()
    this.crane.texture=mat.crane
    this.runner.texture=this.crew.texture=mat.worker
    this.crate.texture=this.goods.texture=mat.pallet
    this.marker.texture=mat.cone
    this.crew.anchor.set(.5,1)
    this.runner.anchor.set(.5,1)
    for(const s of this.lineSprites){s.visible=false;s.tint=0xffdc74}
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
  private respond(event:Cue,mode:'A'|'B'){
    const cfg=feel[mode]
    const {floor,amount,kind,source}=event
    if(kind==='launch')this.sweep=0
    if(kind==='land'||kind==='combo'){
      this.spray(cfg.dust,-.18,0,0,false,kind==='combo'?0x62ffc9:0xf7d597)
      this.spray(cfg.dust,.18,0,0,false,kind==='combo'?0x62ffc9:0xf7d597)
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
  step(frame:Frame,dt:number,mode:'A'|'B',events:readonly Cue[],changed:boolean){
    const {game:g,view:v}=frame
    const cfg=feel[mode]
    this.burst-=dt
    let dirty=changed||this.flash>0
    this.flash=Math.max(0,this.flash-dt)
    for(const e of events)if(e.index===frame.id){this.respond(e,mode);dirty=true}
    this.sweep+=dt
    const w=v.width
    const u=Math.min(w/420,v.h/840)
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
    if(!dirty)return false
    for(let i=0;i<4;i++){
      const s=this.lineSprites[i]
      s.visible=i<cfg.speedLines&&(g.phase==='up'||g.phase==='down')
      if(!s.visible)continue
      const dir=g.phase==='up'?1:-1
      const y=dir===1?v.bottom:v.bottom-v.ch
      const gap=w*(.06+.03*(i%2))
      const h=Math.max(0,Math.min((25+i*13)*u,dir===1?b-y:y-top+v.ch))
      s.alpha=.45
      s.position.set(i<2?-gap:gap,dir===1?y:y-h)
      s.setSize(2*u,h)
    }
    this.crane.visible=!g.delivered
    this.crane.position.set(-w*.55,top-78*u)
    this.crane.setSize(w*.31,74*u)
    const running=g.phase==='up'||g.phase==='down'
    const work=running?cfg.work*Math.sin(13*this.sweep):0
    const rise=running?cfg.lift*Math.max(0,Math.sin(this.sweep*4)):0
    this.crew.visible=this.crate.visible=!g.delivered
    this.crew.position.set(w*.246,top-5*u)
    this.crew.rotation=work*.12
    this.crew.setSize(23*u,(35-Math.abs(work*4))*u)
    this.crate.position.set(-w*.327,top-(24+this.flash*4)*u)
    this.crate.setSize(44*u,22*u)
    this.runner.visible=this.goods.visible=this.marker.visible=!g.delivered
    this.runner.position.set(w*.55+rise*u,b-4*u)
    this.runner.setSize(26*u,(39+work*3)*u)
    this.runner.rotation=work*.09
    this.goods.position.set(w*.65,b-34*u)
    this.goods.setSize(67*u,34*u)
    this.marker.position.set(-w*.63,b-29*u)
    this.marker.setSize(24*u,29*u)
    return true
  }
}
