import type { GameEvent } from './core/game'

export type Feel='A'|'B'
export const mix={
  voices:10,volume:.38,
  A:{gain:.7,beat:.115,tail:.75},
  B:{gain:1,beat:.075,tail:1}
}
export class Sound {
  private context?:AudioContext
  private master?:GainNode
  private active=0
  private lastCoin=-1
  private lastCharge=0
  volume=mix.volume
  muted=false
  mode:Feel='B'
  unlock=()=>{
    if(!window.AudioContext||this.muted)return
    if(!this.context){
      this.context=new AudioContext()
      this.master=this.context.createGain()
      this.master.gain.value=this.volume
      this.master.connect(this.context.destination)
    }
    if(this.context.state==='suspended')void this.context.resume().catch(()=>{})
  }
  set(value:number,mute=false){
    this.volume=value
    this.muted=mute
    if(!mute)this.unlock()
    if(this.master&&this.context)this.master.gain.setTargetAtTime(mute?0:value,this.context.currentTime,.012)
  }
  private tone(from:number,to:number,duration:number,gain:number,type:OscillatorType='sine',delay=0){
    const ctx=this.context,master=this.master
    if(!ctx||!master||this.muted||ctx.state==='closed'||this.active>=mix.voices)return
    const t=ctx.currentTime+delay,end=t+duration*mix[this.mode].tail
    const osc=ctx.createOscillator(),amp=ctx.createGain()
    osc.type=type
    osc.frequency.setValueAtTime(from,t)
    osc.frequency.exponentialRampToValueAtTime(to,end)
    amp.gain.setValueAtTime(.0001,t)
    amp.gain.linearRampToValueAtTime(gain*mix[this.mode].gain,t+.005)
    amp.gain.exponentialRampToValueAtTime(.0001,end)
    osc.connect(amp).connect(master)
    this.active++
    osc.onended=()=>{osc.disconnect();amp.disconnect();this.active--}
    osc.start(t);osc.stop(end+.005)
  }
  charge(value:number){
    const step=Math.floor(value*6)
    if(step>this.lastCharge){
      if(step===6){
        this.tone(660,670,.15,.24)
        this.tone(990,990,.2,.17,'sine',.05)
      }else this.tone(140+step*45,98+step*31,.07,.17,'triangle')
    }
    this.lastCharge=step
  }
  cue(e:GameEvent){
    const rich=this.mode==='B'
    switch(e.kind){
      case 'launch':
        this.tone(95,495,.21,.31,'triangle')
        if(rich)this.tone(175,46,.13,.43)
        break
      case 'coin':{
        const t=this.context?.currentTime??0
        if(e.source==='combo'||e.source==='delivery'||(e.source==='floor'&&t-this.lastCoin<mix[this.mode].beat))return
        this.lastCoin=t
        const f=740*[1,1.125,1.25,1.5,1.67][e.floor%5]
        this.tone(f,f,.095,.10)
        if(rich)this.tone(f*1.5,f*1.5,.078,.056,'sine',.019)
        break
      }
      case 'apex':if(e.amount&&rich)this.tone(440,880,.16,.12);break
      case 'land':this.tone(135,39,.22,.46,'triangle');break
      case 'combo':
        this.tone(540,810,.13,.18)
        this.tone(810+Math.min(e.amount,8)*55,1080,.19,.19,'sine',.042)
        break
      case 'upgrade':case 'delivery':
        (e.kind==='upgrade'?[440,660]:[330,440,554,660,880]).forEach((f,i)=>this.tone(f,f,.29,.18,'triangle',i*.064))
    }
  }
  destroy(){if(this.context)void this.context.close()}
}
