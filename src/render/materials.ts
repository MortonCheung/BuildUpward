import { equipment } from './site'
import {paint,rect,line,amber,ink,dark} from './brush'

function storey(stage:number){
  return paint(512,128,c=>{
    rect(c,['#ebe5d9','#c8bfac','#aa9e89','#958a78','#837261'][stage],0,0,512,128)
    for(const a of [0,336]){
      if(stage<2){
        line(c,'#a29c90',8,a+9,2,a+166,124)
        line(c,'#b4ad9f',8,a+9,124,a+166,2)
        if(stage===1)rect(c,'#bab2a3',a,67,176,61)
      }else{
        rect(c,'#645f56',16+a,18,144,88)
        rect(c,ink,16+a,22,144,85)
        for(let j=0;j<3;j++){
          const x=a+21+j*46
          rect(c,['','','#777d7b','#b1c3bf','#ffe49c'][stage],x,27,42,74)
          rect(c,['','','#8b8e88','#d1d9ce','#fff5c9'][stage],x,29,42,18)
          rect(c,ink,x,49,42,4)
        }
        rect(c,'#d5c9ad',a+13,107,150,5)
      }
      rect(c,ink,a,0,13,128)
      rect(c,ink,a+163,0,13,128)
      rect(c,'#5a5a55',a+1,0,4,128)
      rect(c,dark,a,0,176,9)
      rect(c,'#52524b',a,0,176,3)
      rect(c,'#00000023',a+12,9,151,8)
      rect(c,ink,a,124,176,4)
    }
  })
}
function machine(){
  return paint(192,144,c=>{
    c.fillStyle=dark
    c.beginPath(); c.roundRect(0,0,192,144,11); c.fill()
    rect(c,'#d87519',6,6,180,131)
    rect(c,amber,6,6,180,114)
    rect(c,'#ffe181',7,6,178,8)
    rect(c,'#f39419',10,114,172,7)
    for(const x of [18,173]){
      for(const y of [24,109]){c.fillStyle=ink;c.beginPath();c.arc(x,y,4,0,7);c.fill()}
      rect(c,ink,x-4,44,8,45)
    }
    for(const y of [45,74])line(c,ink,12,62,y+20,96,y,130,y+20)
  })
}
function warning(){
  return paint(128,32,c=>{
    rect(c,ink,0,0,128,32)
    for(let i=0;i<4;i++)line(c,amber,12,i*32+5,31,i*32+26,1)
    rect(c,ink,0,0,128,3)
    rect(c,ink,0,29,128,3)
  })
}
export function materials(){
  const tiles=[0,1,2,3,4].map(storey)
  // Prevent thin crossbars from aliasing when storeys shrink into a distant skyline.
  for(const tile of tiles){tile.source.autoGenerateMipmaps=true;tile.source.style.maxAnisotropy=4}
  const rail=paint(128,64,c=>{
    rect(c,dark,0,0,128,64)
    for(const x of [7,118]){
      rect(c,'#858684',x,0,3,64)
      rect(c,'#666762',x-3,2,9,4)
    }
    for(const x of [47,80])rect(c,'#44494b',x,0,2,64)
  })
  const pit=paint(192,256,c=>{
    rect(c,'#827868',0,0,192,256)
    rect(c,dark,6,0,180,248)
    for(const x of [15,174]){
      rect(c,'#5e615e',x,0,3,248)
      for(let i=1;i<10;i++)rect(c,'#9f9f94',x-4,25*i,11,2)
    }
    rect(c,'#66665e',46,235,100,13)
  })
  const spring=paint(128,256,c=>{
    for(let i=0;i<12;i++){
      const x=i%2?10:118,y=i*20+8
      line(c,i%2?'#97978f':'#ede7d5',11,x,y,128-x,y+20)
    }
  })
  const roof=paint(256,64,c=>{
    for(let j=0;j<=4;j++)rect(c,ink,6+j*60,3,4,42)
    for(const y of [2,22])rect(c,ink,5,y,245,4)
    rect(c,ink,0,44,256,20)
    rect(c,'#656158',0,45,256,4)
  })
  const car=machine(),stripe=warning()
  return {tiles,rail,pit,spring,car,stripe,roof,...equipment()}
}
export type Materials=ReturnType<typeof materials>
