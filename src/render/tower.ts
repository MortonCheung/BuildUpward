import { Container, Sprite, Text, Texture, TilingSprite } from 'pixi.js'
import { FeedbackLayer } from './feedback'
import type { Frame,Cue } from '../scene'
import type { Materials } from './materials'
import { world } from '../core/world'

// One non-empty (lo, hi] interval per retained threshold. Positions are floor units.
export function bands(topK:readonly number[]){
  const out:{lo:number,hi:number,stage:number}[]=[]
  let lo=0
  for(let i=0;i<topK.length;i++){
    const hi=topK[i]
    if(hi>lo)out.push({lo,hi,stage:Math.ceil(4*(topK.length-i)/topK.length)-1})
    lo=hi
  }
  return out
}
function place(s:Sprite,x:number,y:number,w:number,h:number){
  s.position.set(x,y)
  s.setSize(w,h)
}
function repeat(s:TilingSprite,x:number,y:number,w:number,h:number,period:number){
  s.position.set(x,y)
  s.width=w
  s.height=h
  s.tileScale.set(w/s.texture.width,period/s.texture.height)
}
export class Tower extends Container {
  private body = this.addChild(new Container())
  private wall = this.addChild(new Sprite())
  private lighting?:TilingSprite
  private rails = this.addChild(new TilingSprite())
  private pit = this.addChild(new Sprite())
  private spring = this.addChild(new Sprite())
  private cap = this.addChild(new Sprite(Texture.WHITE))
  private lintel = this.addChild(new Sprite(Texture.WHITE))
  private car = this.addChild(new Sprite())
  private beams = [-1,1].map(()=>this.addChild(new Sprite(Texture.WHITE)))
  private stripes = [-1,1].map(()=>this.addChild(new Sprite()))
  private fences = [-1,1].map(()=>this.addChild(new Sprite()))
  private labels:Text[]=[]
  private feedbackLayer:FeedbackLayer
  private structural=''
  private well=''
  private key=''
  get ranges(){return this.body.children.length}

  constructor(private mat:Materials){
    super()
    this.wall.texture=mat.tiles[0]
    this.rails.texture=mat.rail
    this.car.texture=mat.car
    this.pit.texture=mat.pit
    this.spring.texture=mat.spring
    this.lintel.tint=0x343739
    this.beams.forEach(s=>s.tint=0x343739)
    this.stripes.forEach(s=>s.texture=mat.stripe)
    this.fences.forEach(s=>s.texture=mat.roof)
    this.feedbackLayer=this.addChild(new FeedbackLayer(mat))
    this.eventMode='none'
  }
  updateFrame(frame:Frame,counts:{rangeUpdates:number,staticBuilds:number},overview:boolean,dt:number,mode:'A'|'B',events:readonly Cue[]){
    const {view:v,game:g}=frame
    const {x,width:w,ground:b,floor:f,cab:c,ch:h,bottom:y,pit:p}=v
    const head=Math.max(g.height,g.y)*f
    const top=b-head
    const shaft=world.shaft*f
    const beam=(w-shaft)/2
    // 所有装饰尺寸以世界单位×s 派生，随镜头等比缩放。
    const scale=f/100
    const facing=f/450
    const signature=[w,b,f,c,h,g.topK.join(),overview,g.delivered].join('/')
    const key=[signature,x,y,p,head,g.qteOpen,g.charge,g.phase,g.delivering,g.auto,g.autoFlight,mode].join('/')
    const active=this.feedbackLayer.step(frame,dt,mode,events,key!==this.key)
    if(key===this.key)return active
    this.key=key
    this.position.set(x,0)
    if(this.structural!==signature){
      this.structural=signature
      counts.rangeUpdates++
      const items=bands(g.topK)
      while(this.body.children.length>items.length)this.body.removeChildAt(this.body.children.length-1).destroy()
      items.forEach(({lo,hi,stage},i)=>{
        const s=this.body.children[i] as TilingSprite|undefined ?? this.body.addChild(new TilingSprite())
        s.texture=this.mat.tiles[g.delivered?4:stage]
        // LOD groups sub-pixel storeys. A million-floor run still covers only the screen.
        repeat(s,-w/2,b-hi*f,w,(hi-lo)*f,Math.max(f,8))
      })
      this.markers(w,b,f,g.height,overview)
    }
    const well=[w,b,c,p].join('/')
    if(this.well!==well){
      // 仅变换更新（5 个 sprite 重定位），不是静态重建；镜头缩放时随动属预期。
      this.well=well
      place(this.pit,-shaft/2-5*scale,b,shaft+10*scale,p)
      for(let i=0;i<2;i++){
        const a=i?shaft/2:-w/2
        place(this.beams[i],a-7*facing,b-6*scale,beam+14*facing,13*scale)
        place(this.stripes[i],a+beam*.235,b-6*scale,beam*.53,12*scale)
      }
    }
    // Sweep one clipped tile from the roof to the car; no per-floor light objects.
    const lit=(g.height-g.y)*f
    if(g.delivering&&lit>0){
      this.lighting??=this.addChildAt(new TilingSprite({texture:this.mat.tiles[4]}),2)
      repeat(this.lighting,-w/2,top,w,lit,Math.max(f,8))
    }else if(this.lighting){
      this.lighting.destroy()
      this.lighting=undefined
    }
    this.wall.visible=g.y>g.height
    if(this.wall.visible)place(this.wall,-w/2,top,w,(g.y-g.height)*f)
    this.fences.forEach((s,i)=>{
      s.visible=head>1
      if(s.visible)place(s,(i?shaft/2:-w/2)-3*facing,top-28*scale,beam+6*facing,29*scale)
    })
    const roof=top-h-4*scale
    if(this.rails.y!==roof||this.rails.width!==shaft||this.rails.height!==b-roof){
      repeat(this.rails,-shaft/2,roof,shaft,b-roof,48*scale)
      place(this.lintel,-shaft/2-4*scale,roof-7*scale,shaft+8*scale,8*scale)
    }
    const cap=Math.max(b,y)
    place(this.spring,-c*.37,cap+4*scale,c*.74,Math.max(3,b+p*.93-cap-4*scale))
    place(this.cap,-c*.51,cap,c*1.02,7*scale)
    this.cap.tint=g.qteOpen?0x57f1cb:g.charge===1?0xffc030:0xbab8aa
    const squish=mode==='B'?Math.min(1,Math.max(0,(y-b)/Math.max(1,v.drag))):0
    const width=c*(1+.05*squish),height=h*(1-.05*squish)
    this.lintel.tint=g.auto||g.autoFlight?0x329f8a:0x343739
    this.car.tint=g.charge===1?0xfff6bf:0xffffff
    place(this.car,-width/2,y-height,width,height)
    return true
  }
  private markers(w:number,b:number,f:number,height:number,overview:boolean){
    const target=Math.max(1,Math.ceil(53/f))
    const exp=10**Math.floor(Math.log10(target))
    const stride=([1,2,5,10].find(n=>n*exp>=target)??10)*exp
    let used=0
    for(let i=Math.min(height,Math.floor(b/f));i>0&&!overview&&used<10;i=i===height?Math.floor((i-stride*.68)/stride)*stride:i-stride){
      const y=b-i*f
      if(y<0)continue
      let label=this.labels[used]
      if(!label){
        label=this.addChild(new Text({text:'',style:{fontFamily:'monospace',fontSize:13,fontWeight:'bold',fill:0x625e55}}))
        label.anchor.set(0,.5)
        this.labels.push(label)
      }
      label.visible=true
      label.alpha=used?0.76:1
      // 层号是世界标注，随镜头缩放但保持最低可读。
      label.scale.set(Math.min(1,Math.max(0.4,f/30)))
      label.text='– '+(i>=1000000?(i/1e6).toFixed(1)+'M':i>=10000?Math.round(i/1000)+'k':i)+'F'
      label.position.set(w/2+12*f/100,y)
      used++
    }
    for(let i=used;i<this.labels.length;i++)this.labels[i].visible=false
  }
}
