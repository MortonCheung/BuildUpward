'use strict';
const $ = id => document.getElementById(id);
const ink = '#192b40', cream = '#fff2be', gold = '#ffc344', orange = '#de632e';
function seeded(seed) {
  return () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
}
function surface(w,h) {
  const element=document.createElement('canvas');
  element.width=w;
  element.height=h;
  return element;
}
let pen;
function use(element) {
  pen=element.getContext('2d');
  pen.imageSmoothingEnabled=false;
  return pen;
}
function rect(x,y,w,h,color){
  pen.fillStyle=color;
  pen.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function box(x,y,w,h,color,r=2) {
  rect(x+r,y,w-2*r,h,color);
  rect(x,y+r,w,h-2*r,color);
  if(r>1)rect(x+1,y+1,w-2,h-2,color);
}
function plate(x,y,w,h,fill,edge=ink,r=3){
  box(x,y,w,h,edge,r);
  box(x+2,y+2,w-4,h-4,fill,Math.max(1,r-1));
}
function dot(x,y,r,c,ry=r){
  for(let i=-ry;i<=ry;i++){
    const half=Math.round(r*Math.sqrt(1-(i/(ry+.3))**2));
    rect(x-half,y+i,half*2+1,1,c);
  }
}
function line(x,y,u,v,c,size=1){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
  for(let i=0;i<=n;i++)rect(x+(u-x)*i/n,y+(v-y)*i/n,size,size,c);
}
function star(x,y,r,c){
  rect(x-r,y,2*r+1,1,c);
  rect(x,y-r,1,2*r+1,c);
  if(r>2)rect(x-1,y-1,3,3,c);
}
function arrows(x,y,s,color){
  for(const k of [0,4]){
    line(x-4*s,y+(k+3)*s,x,y+k*s,color,s*2);
    line(x,y+k*s,x+4*s,y+(k+3)*s,color,s*2);
  }
}
function gradient(y,h,colors){
  const g=pen.createLinearGradient(0,y,0,y+h);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
}
function print(txt,x,y,sz,c){
  pen.font=sz+'px Pixel,Microsoft YaHei';
  pen.textAlign='center';
  pen.textBaseline='middle';
  pen.fillStyle=c;
  pen.fillText(txt,x,y);
}
function stripes(x,y,w,h,c){
  for(let i=0;i<h;i++)
    for(let j=0;j<w;j++)
      if((j+i)%10<5)rect(x+j,y+i,1,1,c);
}
function icons(muted){
  use($('logo'));
  plate(1,4,26,21,gold);
  rect(4,6,20,2,cream);
  rect(3,21,22,2,orange);
  arrows(13,10,1,ink);
  for(const x of [4,22])rect(x,17,2,2,ink);
  use($('book'));
  plate(3,2,17,19,'#de7535',ink,1);
  rect(6,4,2,14,gold);
  rect(6,17,12,2,cream);
  star(13,10,3,cream);
  use($('speaker'));
  pen.clearRect(0,0,22,22);
  rect(2,8,6,7,ink);
  for(let i=0;i<6;i++)rect(5+i,8-i,2,7+2*i,ink);
  if(!muted){
    for(let i of [0,4]){
      line(13+i,8-i/2,15+i,10,ink,2);
      line(15+i,11,13+i,13+i/2,ink,2);
    }
  }else{
    line(14,8,19,14,ink,2);
    line(19,8,14,14,ink,2);
  }
}
