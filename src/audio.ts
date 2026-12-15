import type { GameEvent } from './core/game'

// 可选冲击强度：game.ts 未声明该字段，事件如携带可直接读取，
// 否则用上一次蓄力值近似（满蓄力→重触底）。
type ImpactEvent = GameEvent & { impact?: number }

export type Feel='A'|'B'
export const mix={
  voices:10,volume:.38,
  A:{gain:.7,beat:.115,tail:.75,charge:.8,noise:.6},
  B:{gain:1,beat:.075,tail:1,charge:1,noise:1}
}
export class Sound {
  private context?:AudioContext
  private master?:GainNode
  private active=0
  private lastCoin=-1
  private coinRepeat=0
  private releaseCharge=0
  private fullArmed=true
  private chargeOsc?:OscillatorNode
  private chargeAmp?:GainNode
  private noiseBuffer?:AudioBuffer
  private recent:Partial<Record<GameEvent['kind'],number>>={}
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
  private now(){return this.context?.currentTime??Date.now()/1000}
  // 同类事件最小间隔：过密的重复合并为一次，防高频疲劳。
  private guard(kind:GameEvent['kind'],gap:number){
    const t=this.now()
    if(t-(this.recent[kind]??-Infinity)<gap)return false
    this.recent[kind]=t
    return true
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
  // 白噪瞬态：BufferSource + 滤波，短促点缀机械感，克制使用。
  private noise(duration:number,freq:number,q:number,gain:number,type:BiquadFilterType='bandpass'){
    const ctx=this.context,master=this.master
    if(!ctx||!master||this.muted||ctx.state==='closed'||this.active>=mix.voices||gain<=0)return
    if(!this.noiseBuffer){
      const len=Math.floor(ctx.sampleRate*.25),buf=ctx.createBuffer(1,len,ctx.sampleRate),data=buf.getChannelData(0)
      for(let i=0;i<len;i++)data[i]=Math.random()*2-1
      this.noiseBuffer=buf
    }
    const t=ctx.currentTime,end=t+Math.max(duration,.01)*mix[this.mode].tail
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain()
    src.buffer=this.noiseBuffer
    filter.type=type
    filter.frequency.value=freq
    filter.Q.value=q
    amp.gain.setValueAtTime(Math.max(gain*mix[this.mode].gain*mix[this.mode].noise,.0001),t)
    amp.gain.exponentialRampToValueAtTime(.0001,end)
    src.connect(filter).connect(amp).connect(master)
    this.active++
    src.onended=()=>{src.disconnect();filter.disconnect();amp.disconnect();this.active--}
    src.start(t);src.stop(end+.005)
  }
  // 蓄力音：单个持续三角波随蓄力连续调制（频率/音量平滑 setTargetAtTime），
  // 松手快速淡出；满蓄力保留双音确认。
  charge(value:number){
    const v=Math.max(0,Math.min(1,value))
    if(v>0)this.releaseCharge=v
    if(v>=.98&&this.fullArmed){
      this.fullArmed=false
      this.tone(660,670,.15,.24)
      this.tone(990,990,.2,.17,'sine',.05)
    }else if(v<.9)this.fullArmed=true
    if(v<=0){this.stopCharge();return}
    const ctx=this.context,master=this.master
    if(!ctx||!master||ctx.state==='closed')return
    const t=ctx.currentTime
    let osc=this.chargeOsc,amp=this.chargeAmp
    if(!osc||!amp){
      const o=ctx.createOscillator(),a=ctx.createGain()
      o.type='triangle'
      a.gain.setValueAtTime(.0001,t)
      o.connect(a).connect(master)
      o.onended=()=>{o.disconnect();a.disconnect()}
      o.start(t)
      this.chargeOsc=o;this.chargeAmp=a
      osc=o;amp=a
    }
    const tau=v>.9?.03:.06
    osc.frequency.setTargetAtTime(98*Math.pow(3.4,v),t,tau)
    const g=(.028+.078*v)*mix[this.mode].gain*mix[this.mode].charge
    amp.gain.setTargetAtTime(this.muted?.0001:Math.max(g,.0001),t,tau)
  }
  private stopCharge(){
    const osc=this.chargeOsc,amp=this.chargeAmp
    if(!osc||!amp)return
    this.chargeOsc=this.chargeAmp=undefined
    const ctx=this.context
    if(!ctx||ctx.state==='closed'){osc.disconnect();amp.disconnect();return}
    amp.gain.setTargetAtTime(.0001,ctx.currentTime,.035)
    osc.stop(ctx.currentTime+.2)
  }
  cue(e:GameEvent){
    const rich=this.mode==='B'
    switch(e.kind){
      case 'launch':
        if(!this.guard('launch',.08))return
        this.tone(95,495,.21,.31,'triangle')
        if(rich)this.tone(175,46,.13,.43)
        this.noise(.02,2100,1.3,rich?.16:.1)
        break
      case 'coin':{
        const t=this.now()
        if(e.source==='combo'||e.source==='delivery'||(e.source==='floor'&&t-this.lastCoin<mix[this.mode].beat))return
        this.coinRepeat=t-this.lastCoin<.5?Math.min(this.coinRepeat+1,8):0
        this.lastCoin=t
        const fade=Math.max(.5,1-this.coinRepeat*.08)
        const f=740*[1,1.125,1.25,1.5,1.67][e.floor%5]*(1+(Math.random()-.5)*.014)
        this.tone(f,f,.095,.1*fade)
        if(rich)this.tone(f*1.5,f*1.5,.078,.056*fade,'sine',.019)
        break
      }
      case 'apex':
        if(!this.guard('apex',.1)||!e.amount||!rich)return
        this.tone(440,880,.16,.12)
        break
      case 'land':{
        if(!this.guard('land',.12))return
        const impact=Math.max(0,Math.min(1,(e as ImpactEvent).impact??this.releaseCharge))
        this.tone(150-42*impact,52-20*impact,.18+.13*impact,.42+.12*impact,'triangle')
        if(rich)this.tone(74-16*impact,36-8*impact,.22+.1*impact,.26+.14*impact,'sine',.012)
        if(impact>.55)this.noise(.05,420+380*impact,1.1,(rich?.13:.09)*impact,'lowpass')
        break
      }
      case 'combo':{
        if(!this.guard('combo',.05))return
        const n=Math.min(Math.max(e.amount,1),17)
        const f=392*Math.pow(2,Math.min(n-1,8)*2/12)
        this.tone(f,f*1.03,.075,.17,'triangle')
        this.tone(f*1.5,f*1.5,.11,.18,'sine',.052)
        if(n>=5){
          this.tone(f*2,f*2,.12,.11,'sine',.088)
          if(rich)this.tone(f*3,f*3,.08,.06,'triangle',.114)
        }
        break
      }
      case 'upgrade':case 'delivery':
        if(!this.guard(e.kind,.12))return
        (e.kind==='upgrade'?[440,660]:[330,440,554,660,880]).forEach((f,i)=>this.tone(f,f,.29,.18,'triangle',i*.064))
    }
  }
  destroy(){
    this.stopCharge()
    this.chargeOsc=this.chargeAmp=undefined
    if(this.context)void this.context.close()
  }
}
