import {expect,it} from 'vitest'
import {Camera,layout} from '../src/camera'
const camera=new Camera()
const pose={height:6,y:0,phase:'idle',charge:0,releaseCharge:0,flightAge:0,landingAge:Infinity}
it('镜头按楼高缩放，与回落和判定无关',()=>{
 for(const [w,h] of [[1920,1080],[900,600],[720,450]]){
  for(const height of [0,6,7,12,36,1000,1e6]){
   const idle=camera.frame({...pose,height},w,h)
   const apex=camera.frame({...pose,height,y:height,phase:'down'},w,h)
   expect(apex.floor).toBe(idle.floor)
   expect(apex.ground).toBe(idle.ground)
   expect(apex.bottom-apex.ch).toBeGreaterThan(h*.04)
   expect(Math.abs(idle.x-w*.5275)).toBeLessThanOrEqual(.5)
   expect(idle.ground+idle.pit).toBeLessThan(h)
   expect(idle.drag).toBeLessThan(idle.pit)
  }
 }
})
it('施工超出旧高度后每帧连续拉远，底座不漂移',()=>{
 let last=Infinity
 for(let y=6;y<=40;y+=.05){
  const v=camera.frame({...pose,y},1440,900)
  expect(v.floor).toBeLessThanOrEqual(last)
  if(last!==Infinity)expect(last-v.floor).toBeLessThan(1)
  expect(v.ground).toBe(Math.round(900*layout.ground))
  last=v.floor
 }
})
