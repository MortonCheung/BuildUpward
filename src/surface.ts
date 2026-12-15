import type {View} from './camera'
import {viewport} from './camera'
export function surface(){
 const host=document.getElementById('root')!
 host.innerHTML=`<div id="world"></div>
 <main data-testid="game">
 <div data-testid="base"></div><div data-testid="lift"></div>
 <div id="prompt"></div><div id="hud"></div></main>`
 const world=host.querySelector<HTMLElement>('#world')!,hud=host.querySelector<HTMLElement>('#hud')!
 const main=host.querySelector('main')!, lift=main.querySelector<HTMLElement>('[data-testid=lift]')!,
 base=main.querySelector<HTMLElement>('[data-testid=base]')!,prompt=main.querySelector<HTMLElement>('#prompt')!
 let key='',geometry=''
 function fit(){
  const size=viewport(),{w,h,left,top,scale}=size
  const next=[w,h,left,top].join()
  if(key!==next){
   key=next
   host.style.cssText=`width:${w}px;height:${h}px;left:${left}px;top:${top}px;--unit:${scale}px`
   hud.style.cssText=`width:${w/scale}px;height:${h/scale}px;transform:scale(${scale})`
  }
  return size
 }
 function position(v:View,enabled:boolean,open:boolean){
  const {x,cab,ch,bottom,ground,h}=v
  const signature=[x,cab,ch,bottom,ground,h,enabled,open].join()
  if(signature===geometry)return
  geometry=signature
  lift.style.cssText=`left:${x}px;top:${bottom-ch/2}px;width:${cab+8}px;height:${Math.max(ch+6,40)}px;pointer-events:${enabled?'auto':'none'}`
  base.style.cssText=`left:${x}px;top:${ground-ch}px;width:${cab*1.58}px;height:${h-ground+ch}px;pointer-events:${open?'auto':'none'}`
 }
 return {host,world,hud,main,lift,base,prompt,fit,position}
}
