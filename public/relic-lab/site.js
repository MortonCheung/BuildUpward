const world=$('world'), background=surface(1,1);
let W,H,mid,ground,unit,origin;
function cloud(x,y,w,rng){
  const parts=[];
  for(let i=0;i<10;i++){
    const dx=w*(i+.5)/10;
    parts.push([x+dx,y,Math.round(w*(.055+.09*rng())*(.8+.3*Math.sin(i/3)))]);
  }
  for(const [offset,c] of [[5,'#bde3e5'],[2,'#ffefd1'],[0,'#fffbe2']]){
    for(const [ax,ay,r] of parts){
      for(let k=0;k<r;k+=2){
        const hw=Math.round(Math.sqrt(r*r-k*k));
        rect(ax-hw,ay-k+offset,2*hw,2,c);
      }
    }
    rect(x-w*.05,y+offset,w*1.13,2,c);
  }
}
function skyline(base,range,palette,rng){
  let x=-5;
  while(x<W){
    const w=9+Math.floor(rng()*30), h=8+Math.floor(rng()*range);
    const top=base-h;
    rect(x,top,w,h,palette[0]);
    rect(x,top,w*.32,h,palette[1]);
    if(rng()<.7)rect(x+3,top-5,w*.56,5,palette[0]);
    if(rng()<.4)rect(x+5,top-13,1,12,palette[0]);
    const step=rng()<.5?4:6;
    for(let y=top+4;y<base-2;y+=6){
      for(let a=x+2;a<x+w-2;a+=step)
        if(rng()<.8)rect(a,y,step-2,3,rng()<.12?'#fee6aa':palette[2]);
    }
    x+=w+Math.floor(rng()*5);
  }
}
function crane(x,y,dir){
  pen.save();
  pen.translate(x,y);
  pen.scale(dir,1);
  const edge='#976055',lit='#ffe096',metal='#df9253';
  for(let i=0;i<15;i++){
    line(-4,7+10*i,4,17+10*i,edge,2);
    line(4,7+10*i,-4,17+10*i,metal);
    rect(-5,7+10*i,11,2,edge);
  }
  for(const a of [-6,4]){
    rect(a,2,3,165,edge);
    rect(a,3,1,165,lit);
  }
  line(-34,0,0,-21,edge);
  line(0,-21,62,0,edge);
  line(0,-21,27,0,edge);
  line(-6,-1,0,-22,metal,2);
  line(6,-1,0,-22,metal,2);
  for(let a=-36;a<71;a+=9){
    line(a,0,a+5,7,edge);
    line(a+5,7,a+9,0,edge);
  }
  rect(-38,-1,116,2,edge);
  rect(-38,-1,116,1,lit);
  rect(-38,6,116,2,edge);
  rect(-38,5,116,1,metal);
  rect(-35,8,18,7,'#546d79');
  rect(-33,8,5,5,'#74929d');
  rect(-42,0,10,11,metal);
  rect(5,0,12,13,edge);
  rect(6,1,10,9,lit);
  rect(7,2,8,6,'#567182');
  rect(10,2,1,6,lit);
  rect(49,7,7,3,edge);
  for(const a of [50,54])rect(a,9,1,32,'#627988');
  rect(50,39,5,4,edge);
  line(52,43,40,52,'#627988');
  line(52,43,64,52,'#627988');
  rect(34,52,37,6,'#456479');
  rect(34,53,37,2,'#8fa9b2');
  for(const a of [39,63])rect(a,52,2,6,metal);
  pen.restore();
}
function localTower(x,y,floors){
  for(let i=0;i<floors;i++){
    const top=y+i*19;
    for(let j=0;j<3;j++){
      const a=x+j*19;
      if(i>=2){
        rect(a,top,19,19,'#67879a');
        rect(a+2,top+3,13,10,'#435d74');
        rect(a+3,top+4,10,7,(i+j)%3?'#76b1bf':'#ffd696');
      }else{
        line(a,top,a+18,top+18,'#7596a1',2);
        line(a,top+18,a+18,top,'#7596a1',2);
      }
      rect(a,top,3,19,'#425d70');
    }
    rect(x-2,top,62,3,'#425d70');
    rect(x-2,top,62,1,'#f8d599');
  }
  rect(x+57,y,3,floors*19,'#425d70');
  for(let i=0;i<5;i++)rect(x+14*i,y-6,1,6,'#425d70');
  rect(x,y-6,57,1,'#425d70');
  rect(x+8,y-21,1,21,ink);
  for(let i=0;i<13;i++)rect(x+9+i,y-20+Math.round(Math.sin(i*.4)),1,7-i*.4,'#f06243');
}
function cone(x,y){
  box(x-9,y-3,19,4,ink,1);
  for(let i=0;i<16;i++){
    const w=1+Math.floor(i/3);
    rect(x-w-1,y-19+i,2*w+3,1,ink);
    rect(x-w,y-19+i,2*w+1,1,i>5&&i<10?cream:'#f57638');
    rect(x+w-1,y-19+i,2,1,i>5&&i<10?'#d1b897':'#b34430');
  }
}
function crate(x,y){
  plate(x,y,25,22,'#a35027',ink,1);
  for(let i=0;i<4;i++)rect(x+3+i*5,y+2,4,18,'#d58a44');
  for(const j of [2,16]){
    rect(x+2,y+j,21,3,'#ffbf63');
    rect(x+2,y+j+3,21,1,'#8a422c');
  }
  line(x+4,y+14,x+17,y+4,'#8a422c',3);
  line(x+4,y+13,x+17,y+3,'#ffbf63',3);
  for(let i of [3,20])for(let j of [3,17])rect(x+i,y+j,2,1,ink);
}
function worker(x,y,side,time){
  pen.save();
  pen.translate(x,y);
  pen.scale(side,1);
  box(-6,-5,6,5,ink,1);
  box(2,-5,6,5,ink,1);
  rect(-5,-9,11,6,'#284361');
  pen.translate(0,Math.round(Math.sin(time*.003+x)*.65));
  plate(-7,-16,15,12,'#f19532');
  rect(-4,-13,2,7,cream);
  rect(3,-13,2,7,cream);
  box(-9,-12,5,7,ink,1);
  rect(-8,-11,3,4,'#5386a4');
  plate(-7,-24,16,11,'#ffc08a');
  rect(-5,-22,3,7,'#724e43');
  rect(2,-20,2,3,ink);
  rect(6,-20,1,3,ink);
  plate(-9,-30,18,10,gold,3);
  rect(-5,-28,8,2,cream);
  rect(-1,-29,2,7,'#ef8b26');
  rect(-10,-23,22,3,ink);
  rect(-9,-23,20,2,gold);
  const wave=Math.round(Math.sin(time*.008)*1.5);
  line(6,-10,10,-13+wave,ink,5);
  line(7,-10,10,-12+wave,'#437699',3);
  box(10,-16+wave,5,6,ink,1);
  rect(11,-15+wave,3,4,cream);
  pen.restore();
}
function drawSite(){
  background.width=W;
  background.height=H;
  use(background);
  const rng=seeded(849);
  rect(0,0,W,H,gradient(0,ground,['#51b9e2','#91dfe9','#ffe1af','#ffbe88']));
  const sunX=mid+Math.min(131,mid*.76);
  for(let r=44;r>24;r-=4)dot(sunX,origin+86,r,'#fffedb20');
  dot(sunX,origin+86,24,'#fffad4');
  for(let i=0;i<20;i++)rect(rng()*W,rng()*ground*.68,5+rng()*30,1,'#fffbe349');
  for(let i=0;i<9;i++)cloud(rng()*W-50,origin+30+rng()*98,30+rng()*62,rng);
  for(let x=-60;x<W;x+=80)cloud(x,origin+140+rng()*25,106,rng);
  skyline(ground-24,72,['#a7c7c5','#c0d4c7','#d2dbbf'],rng);
  crane(mid-Math.min(173,mid*.84),origin+90,1);
  crane(mid+Math.min(188,mid*.88),origin+123,-1);
  skyline(ground-12,63,['#79a6b5','#93b8b9','#6392a8'],rng);
  skyline(ground,50,['#537691','#7394a5','#405e7c'],rng);
  localTower(mid-252,ground-95,5);
  localTower(mid+201,ground-114,6);
  for(let x=mid-360;x<W;x+=35){
    rect(x,ground-31,4,31,ink);
    rect(x,ground-30,2,29,'#608097');
    rect(x-1,ground-31,6,4,ink);
    rect(x-1,ground-31,6,2,gold);
  }
  for(let h of [11,26]){
    rect(0,ground-h,W,3,ink);
    rect(0,ground-h,W,1,'#b2c5ca');
  }
  rect(0,ground-1,W,H-ground+1,'#2d4962');
  rect(0,ground,W,36,'#71909b');
  rect(0,ground,W,3,'#ffdfa3');
  for(let x=mid-400;x<W+100;x+=37)line(x,ground,x+(x-mid)*.28,ground+36,'#495f74');
  for(let y of [7,18,32])rect(0,ground+y,W,1,'#506e81');
  for(let i=0;i<W*.33;i++)rect(rng()*W,ground+3+rng()*31,1+rng()*5,1,rng()<.5?'#a0b5ad':'#506e81');
  rect(0,ground+34,W,6,ink);
  rect(0,ground+35,W,2,'#a5b5ac');
  for(let x=mid-400;x<W;x+=44){
    rect(x,ground+40,3,H,'#1c3148');
    line(x+1,ground+40,x+40,ground+79,'#1c3148',3);
    line(x+39,ground+40,x,ground+79,'#1c3148',3);
    rect(x+7,ground+42,2,2,'#7392a1');
  }
  for(let dir of [-1,1]){
    const px=mid+dir*145;
    dot(px,ground+10,36,'#29405777',4);
    crate(px-17,ground-13);
    crate(px+7,ground-12);
    crate(px,ground-34);
    cone(mid+dir*116,ground+17);
    cone(mid+dir*181,ground+7);
  }
  dot(mid,ground+12,93,'#1d304650',10);
  dot(mid,ground+11,80,'#1d30468a',7);
}
function resize(){
  unit=Math.min(innerHeight/324,innerWidth/189);
  W=Math.round(innerWidth/unit);
  H=Math.round(innerHeight/unit);
  mid=Math.floor(W/2);
  origin=Math.round((H-324)*.50);
  ground=origin+249;
  world.width=W;
  world.height=H;
  document.documentElement.style.setProperty('--scale',unit+'px');
  $('mechanism').style.top=(origin+39)*unit+'px';
  drawSite();
}
function siteFrame(time){
  use(world);
  pen.drawImage(background,0,0);
  for(let i=0;i<5;i++){
    const x=(time*.007+W*.13+i*13)% (W+80)-40;
    const y=origin+69+Math.round(Math.sin(i*4)*8);
    const wing=Math.round(Math.sin(time*.009+i)*2);
    line(x-3,y-wing,x,y,'#44728a');
    line(x,y,x+3,y-wing,'#44728a');
  }
  worker(mid-92,ground+8,1,time);
  worker(mid+94,ground+5,-1,time+1150);
}
