import {layout,type View} from './camera'
type Controls={begin:()=>boolean;drag:(ratio:number)=>void;cancel:()=>void;release:()=>boolean;tap:()=>boolean}
export function bindInput(host:HTMLElement,game:Controls,view:()=>View,sync:()=>void){
 const handlers=new AbortController()
 const opt={signal:handlers.signal,passive:false}
 const lift=host.querySelector<HTMLElement>('[data-testid=lift]')!
 const base=host.querySelector<HTMLElement>('[data-testid=base]')!
 let active:number|null=null,origin=0
 function cancel(){
   if(active===null)return
   const id=active
   active=null
   game.cancel()
   if(lift.hasPointerCapture(id))lift.releasePointerCapture(id)
 }
 function start(e:PointerEvent){
   if(!e.isPrimary||e.button!==0||active!==null)return
   e.preventDefault()
   sync()
   if(game.tap()||e.currentTarget===base||!game.begin())return
   active=e.pointerId
   origin=e.clientY
   try{lift.setPointerCapture(active)}catch{cancel()}
 }
 lift.addEventListener('pointerdown',start,opt)
 base.addEventListener('pointerdown',start,opt)
 function move(e:PointerEvent){
   if(active!==e.pointerId)return
   if(e.cancelable)e.preventDefault()
   const dy=e.clientY-origin
   game.drag(dy<layout.deadZone?0:Math.min(1,dy/view().drag))
 }
 window.addEventListener('pointermove',move,opt)
 window.addEventListener('pointerup',e=>{
   if(active!==e.pointerId)return
   sync();move(e);active=null
   game.release()
 },opt)
 lift.addEventListener('lostpointercapture',e=>{if(active===e.pointerId)cancel()},opt)
 window.addEventListener('pointercancel',e=>{if(active===e.pointerId)cancel()},opt)
 for(const name of ['blur','resize','pagehide'])window.addEventListener(name,cancel,opt)
 document.addEventListener('visibilitychange',cancel,opt)
 window.visualViewport?.addEventListener('resize',cancel,opt)
 const editable=(e:Event)=>e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable=true]')
 for(const name of ['dragstart','selectstart','gesturestart','gesturechange','contextmenu'])
   host.addEventListener(name,e=>{if(!editable(e))e.preventDefault()},opt)
 host.addEventListener('wheel',e=>{if(!editable(e)&&(e.ctrlKey||e.metaKey))e.preventDefault()},opt)
 window.addEventListener('keydown',e=>{
   if(!editable(e)&&(e.ctrlKey||e.metaKey)&&['+','=','-','0'].includes(e.key))e.preventDefault()
 },opt)
 return {cancel,destroy(){cancel();handlers.abort()}}
}
