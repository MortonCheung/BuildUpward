import type {Building} from './core/game'
import type {View} from './camera'
import {rules} from './core/config'
import type {Feel} from './audio'

// 教学提示只在前几次待机与久置时短暂浮现，不常驻画面上。
const teachTimes=3,idleGlance=2.5,idleAgain=8

export function createPrompt(label:HTMLElement,base:HTMLElement){
 let previous='',taught=0,wasIdle=false,idleSince=0,hintUntil=0
 // 底座缩得太小或滑出视口时，QTE 由屏幕空间提示条承接，不随世界缩放。
 const edge=document.createElement('div')
 edge.className='qte-edge'
 edge.hidden=true
 edge.innerHTML='<b aria-hidden="true">↓</b><span></span>'
 const edgeText=edge.querySelector('span')!
 label.parentElement?.append(edge)
 return (b:Building,v:View,enabled:boolean,mode:Feel)=>{
   const {phase,charge,qteOpen,qteSoon,combo}=b
   const state=!enabled?'':phase==='drag'?'pull':qteOpen?'hit':qteSoon?'soon':
   combo>0&&(phase==='rebound'||phase==='up')?'combo':
   phase==='idle'&&!b.auto&&!b.autoFlight&&!b.delivered?'grab':''
   const now=performance.now()
   // 教学提示淡出：前几次待机各闪现一次，此后只在久置时短暂提醒。
   let hint=true
   if(state==='grab'){
     if(!wasIdle){
       wasIdle=true
       idleSince=now
       hintUntil=taught++<teachTimes?now+idleGlance*1000:0
     }
     if(now>hintUntil&&now-idleSince>=idleAgain*1000){
       idleSince=now
       hintUntil=now+idleGlance*1000
     }
     hint=now<=hintUntil
   }else wasIdle=false
   const pct=Math.floor(charge*100)
   const message=state==='pull'?(charge<rules.minCharge?'继续下拉':pct===100?'满蓄力 · 松手':'松手弹射'):
   state==='hit'?'点击底座！':state==='soon'?'准备回弹':state==='combo'?'连击 × '+combo:
   state==='grab'?'按住电梯下拉':''
   const off=v.bottom>innerHeight*.95||v.x+v.cab*.79<0||v.x-v.cab*.79>innerWidth
   const edgeOn=(state==='hit'||state==='soon')&&(off||v.cab*1.58<48)
   edge.hidden=!edgeOn
   const tip=state==='soon'?'准备回弹':'点击底座'
   if(edgeText.textContent!==tip)edgeText.textContent=tip
   const key=[v.w,v.h,v.x,v.cab,state,pct,message,mode,hint].join()
   if(previous===key)return
   previous=key
   base.className=state
   label.className=state+' '+mode
   label.style.left=v.x+v.cab*.89+'px'
   label.style.top=v.ground+v.pit*.47+'px'
   label.hidden=!state
   label.style.opacity=hint?'1':'0'
   label.innerText=state==='pull'?pct+'%  '+message:message
   label.style.setProperty('--power',pct+'%')
 }
}
