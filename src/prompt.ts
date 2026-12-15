import type {Building} from './core/game'
import type {View} from './camera'
import {rules} from './core/config'
import type {Feel} from './audio'

export function createPrompt(label:HTMLElement,base:HTMLElement){
 let previous=''
 return (b:Building,v:View,enabled:boolean,mode:Feel)=>{
   const {phase,charge,qteOpen,qteSoon,combo}=b
   const state=!enabled?'':phase==='drag'?'pull':qteOpen?'hit':qteSoon?'soon':
   combo>0&&(phase==='rebound'||phase==='up')?'combo':
   phase==='idle'&&!b.auto&&!b.autoFlight?'grab':''
   const pct=Math.floor(charge*100)
   const message=state==='pull'?(charge<rules.minCharge?'继续下拉':pct===100?'满蓄力 · 松手':'松手弹射'):
   state==='hit'?'点击底座！':state==='soon'?'准备回弹':state==='combo'?'连击 × '+combo:
   state==='grab'?'按住电梯下拉':''
   const key=[v.w,v.h,v.x,v.cab,state,pct,message,mode].join()
   if(previous===key)return
   previous=key
   base.className=state
   label.className=state+' '+mode
   label.style.left=v.x+v.cab*.89+'px'
   label.style.top=v.ground+v.pit*.47+'px'
   label.hidden=!state
   label.innerText=state==='pull'?pct+'%  '+message:message
   label.style.setProperty('--power',pct+'%')
 }
}
