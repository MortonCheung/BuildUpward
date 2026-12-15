import type {GameEvent} from './core/game'
// Bound presentation work after settlement. Even a stalled frame can cross many floors.
export class Feedback {
 readonly events:GameEvent[]=[]
 private floorSums=new Map<number,GameEvent>()
 push(e:GameEvent){
   if(e.source==='floor'){
     const last=this.floorSums.get(e.index)
     if(last){last.floor=e.floor;last.amount+=e.amount;return}
     this.floorSums.set(e.index,e)
   }
   if(this.events.length<64)this.events.push(e)
 }
 clear(){this.events.length=0;this.floorSums.clear()}
}
