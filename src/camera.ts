export const layout = {
  center:.5275, ground:.758, width:.30, aspectLimit:.49, building:.63,
  drag:.146, pit:.205, cab:.24, release:.085, landing:.165, rebound:.085,
  comboSeconds:1.05, maxDrag:155, deadZone:4, transition:.38,
  hudWidth:1280, hudHeight:760, hudMax:1.27,
}
const L=layout
export function viewport(){
  const vv=window.visualViewport
  const w=Math.round(vv?.width||innerWidth),h=Math.round(vv?.height||innerHeight)
  return {w,h,left:vv?.offsetLeft||0,top:vv?.offsetTop||0,scale:Math.min(L.hudMax,w/L.hudWidth,h/L.hudHeight)}
}
type Pose={height:number,y:number,phase:string,charge:number,releaseCharge:number,flightAge:number,landingAge:number}
export class Camera{
  frame(b:Pose,w:number,h:number,center=L.center,zoom=1){
    const x=Math.round(w*center),ground=Math.round(h*L.ground)
    const width=Math.min(w*L.width,h*L.aspectLimit)*zoom
    // Smooth the first zoom threshold. The roof never leaves the safe region.
    const frontier=Math.max(b.height,b.y)
    const span=frontier<5?6:frontier<7?6+(frontier-5)**2/4:frontier
    const floor=h*L.building/span*zoom
    const drag=Math.min(L.maxDrag,h*L.drag)*zoom
    const cab=width*L.cab,ch=Math.min(cab*.78,h*.074*zoom)
    const compression=b.phase==='drag'||b.phase==='rebound'?b.charge:
      b.phase==='up'?b.releaseCharge*Math.max(0,1-b.flightAge/L.release)**2:
      b.landingAge<L.landing?L.rebound*Math.sin(Math.PI*b.landingAge/L.landing):0
    const bottom=ground-b.y*floor+drag*compression
    return {w,h,x,ground,width,floor,drag,cab,ch,bottom,pit:h*L.pit*zoom}
  }
}
export type View=ReturnType<Camera['frame']>

export const district={centers:[.365,.69],zoom:.70}
export class DistrictCamera{
 private camera=new Camera()
 private amount=0
 get moving(){return this.amount>0&&this.amount<1}
 tick(dt:number,overview:boolean){
   this.amount=Math.max(0,Math.min(1,this.amount+(overview?1:-1)*dt/layout.transition))
 }
 frame(b:Pose,w:number,h:number,index:number,selected:number){
   const t=this.amount*this.amount*(3-2*this.amount)
   const from=index===selected?layout.center:index<selected?-.24:1.24
   return this.camera.frame(b,w,h,from+(district.centers[index]-from)*t,1-(1-district.zoom)*t)
 }
}
