'use strict';
const stage=$('stage'), card=$('card'), pack=$('pack'), egg=$('egg');
const fx=$('fx'), wrapper=$('wrapper');
const storageKey='upward.relicLab.v1';
const fresh=()=>({collection:[],pool:[],pending:null,muted:false});
let save=fresh(), persist=true;
try{
  const local=JSON.parse(localStorage.getItem(storageKey));
  const validId=i=>Number.isInteger(i)&&Boolean(relics[i]);
  if(local&&[local.collection,local.pool].every(a=>Array.isArray(a)&&a.every(validId))
     &&(local.pending===null||validId(local.pending))) save=local;
}catch{persist=false}
function commit(){
  try{localStorage.setItem(storageKey,JSON.stringify(save))}
  catch{persist=false}
  $('count').textContent=save.collection.length+'/12';
}
function lottery(){
  if(save.pending!==null)return save.pending;
  if(!save.pool.length)save.pool=relics.map((_,id)=>id);
  const index=Math.floor(Math.random()*save.pool.length);
  save.pending=save.pool.splice(index,1)[0];
  commit();
  return save.pending;
}
let audio;
function wake(){
  if(save.muted)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
function note(freq,end,length,type='sine',volume=.07,delay=0){
  if(!audio||save.muted)return;
  const at=audio.currentTime+delay;
  const gain=audio.createGain(),osc=audio.createOscillator();
  osc.frequency.setValueAtTime(freq,at);
  osc.frequency.exponentialRampToValueAtTime(end,at+length);
  osc.type=type;
  gain.gain.setValueAtTime(.001,at);
  gain.gain.exponentialRampToValueAtTime(volume,at+.006);
  gain.gain.exponentialRampToValueAtTime(.0001,at+length);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);osc.stop(at+length+.01);
}
function ripSound(d){
  if(!audio||save.muted)return;
  const len=Math.floor(audio.sampleRate*.065);
  const buffer=audio.createBuffer(1,len,audio.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<len;i++)
    samples[i]=(Math.random()-.5)*Math.pow(1-i/len,3)*Math.min(.55,.16+d);
  const src=audio.createBufferSource();
  src.buffer=buffer;
  const filter=audio.createBiquadFilter();
  filter.type='highpass';
  filter.frequency.value=1300+Math.random()*1600;
  src.connect(filter).connect(audio.destination);src.start();
}
function fanfare(){
  [392,523.25,659.25,784,1046.5,1318.5,1568].slice(0,4+tier).forEach((f,i)=>{
    note(f,f,.64,'triangle',.105,.064*i);
    note(f*2,f*2,.31,'sine',.03,.064*i);
  });
}
function soundIcon(){
  icons(save.muted);
  $('sound').setAttribute('aria-label',save.muted?'开启音效':'关闭音效');
}
$('sound').onclick=()=>{
  save.muted=!save.muted;
  soundIcon();
  commit();wake();note(630,900,.19);
  if(save.muted&&audio)audio.suspend().catch(()=>{});
};
let current=0,tier=0,color=cream,style=0,newFind=false;
let phase='idle',began=0,previous=0;
let posX=0,posY=0,tiltX=0,tiltY=0,drag=null,tear=0,tearStart=0;
let examining=false,priorPhase='idle',priorID=0,priorNew=false;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function selectRelic(id){
  current=id;
  tier=relics[id][1];
  color=tiers[tier][1];
  style=[2,4,3,0][tier];
}
function setPhase(next){
  phase=next;
  stage.dataset.step=next;
  began=performance.now();
  drag=null;
  const idle=phase==='idle', capsule=phase==='egg', result=phase==='result';
  const closed=phase==='sealed';
  $('mechanism').hidden=!idle;
  egg.hidden=!['egg','opening'].includes(next);
  pack.hidden=!['sealed','tearing','reveal'].includes(next);
  card.hidden=!['reveal','result'].includes(next);
  $('albumBtn').disabled=!(idle||result);
  $('albumBtn').style.opacity=idle||result?1:.55;
  $('actions').hidden=!(idle||capsule||result||closed);
  $('flip').hidden=!result;
  $('badge').hidden=!result;
  $('draw').hidden=closed;
  $('draw').disabled=!(idle||capsule||result);
  $('badge').textContent='✦ '+(examining?'':newFind?'新发现 · ':'')+tiers[tier][0]+'遗物 ✦';
  $('actionText').textContent=idle?'抽取扭蛋':capsule?'打开扭蛋':examining?'返回图鉴':'再抽一次';
  $('hint').textContent=closed?'按住封口向右撕开  →':result?'拖动查看镭射 · 点击翻面':'';
  if(closed&&document.body.classList.contains('keys'))pack.focus({preventScroll:true});
  if(result)updateFlip();
  if((idle||capsule||result)&&document.body.classList.contains('keys'))$('draw').focus({preventScroll:true});
}
function draw(){
  if(phase!=='idle'&&phase!=='result')return;
  wake();
  selectRelic(lottery());
  newFind=!save.collection.includes(current);
  tear=posX=posY=tiltX=tiltY=0;
  examining=false;
  setPhase('rolling');
  stir();
  for(let i=0;i<12;i++)note(350-i*10,110,.09,'triangle',.1,i*.065);
  note(120,65,.23,'sine',.19,.91);
  note(620,300,.14,'triangle',.08,1.1);
  note(820,630,.15,'triangle',.08,1.25);
}
function openShell(){
  if(phase!=='egg')return;
  wake();setPhase('opening');
  note(340,112,.1,'square',.045);
  note(480,1480,.45,'sine',.1,.14);
  burst(innerWidth/2,innerHeight*.45,46);
}
function act(){
  if(phase==='egg')openShell();
  else if(phase==='result'&&examining)returnToShelf();
  else if(phase==='sealed')finishTear();
  else draw();
}
$('draw').onclick=act;
$('mechanism').onclick=draw;
egg.onclick=openShell;
function shellFrame(elapsed){
  use($('shell'));
  pen.clearRect(0,0,150,160);
  const open=phase==='opening';
  const u=open?clamp(elapsed/540):0;
  const t=open?1:clamp(elapsed/480);
  const lift=open?0:Math.sin(elapsed*.0035)*3;
  const s=.24+.76*(1-(1-t)**3)+.12*Math.sin(t*Math.PI);
  const dy=(origin+214)*unit-innerHeight*.45;
  const dx=29*unit;
  egg.style.transform='translate(-50%,-50%) translate('+dx*(1-t)+'px,'+(dy*(1-t)**2+lift)+'px) scale('+s+') rotate('+((t-1)*250+(open?Math.sin(u*34)*3:Math.sin(elapsed*.002)*4))+'deg)';
  egg.style.opacity=1-clamp((u-.55)/.45);
  const [light,bright,base,dark]=enamel[style];
  for(const dir of [-1,1]){
    pen.save();
    pen.translate(75+dir*u*u*22,80+dir*u*u*102);
    pen.rotate(dir*u*.48);
    pen.beginPath();
    pen.rect(-62,dir===-1?-62:0,124,62);
    pen.clip();
    dot(0,0,57,ink);
    dot(0,0,54,dir===-1?dark:'#677898');
    dot(-4,-4,49,dir===-1?base:'#b6d6dd');
    dot(-8,-8,43,dir===-1?bright:'#fff2cc');
    if(dir===-1){
      line(-39,-22,-26,-36,light,6);
      rect(-20,-40,9,5,light);
      star(30,-24,5,cream);
    }
    rect(-57,-6,115,13,ink);
    rect(-54,-4,109,8,dark);
    rect(-48,-4,88,7,gold);
    rect(-43,-4,60,3,cream);
    dot(0,0,17,ink);
    dot(0,0,14,gold);
    dot(0,0,11,dark);
    arrows(-1,-4,1,cream);
    pen.restore();
  }
}
const packet=surface(320,484);
function paintPacket(){
  use(packet);
  rect(0,0,320,484,gradient(0,484,['#103b65','#317aa1','#312d76','#1b1744']));
  const rng=seeded(320);
  for(let i=0;i<80;i++)line(0,rng()*860-230,320,rng()*300+100,'#f2e8ff0a',2);
  for(let i=0;i<92;i++)star(rng()*320,90+rng()*320,1+Math.floor(rng()*3),'#d6e7ffb0');
  for(let r of [89,97,110]){
    pen.beginPath();pen.arc(160,245,r,0,2*Math.PI);
    pen.strokeStyle='#8cedfba6';pen.lineWidth=2;pen.stroke();
  }
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30;
    line(160+Math.cos(a)*98,245+Math.sin(a)*98,160+Math.cos(a)*105,245+Math.sin(a)*105,'#d5edff',2);
  }
  for(let y of [0,448]){
    rect(0,y,320,36,'#9cb4d2');
    for(let i=0;i<320;i+=6){
      rect(i,y,2,36,'#d5e8f9');rect(i+3,y,2,36,'#465991');
    }
  }
  for(let x of [9,301]){
    rect(x,39,10,406,'#a5d4e733');
    rect(x,40,2,405,'#f8fff6aa');
  }
  for(let x=0;x<320;x+=7){
    rect(x,61,4,2,'#fffad9');
    rect(x,419,5,3,'#e4fbee');
  }
  for(let i=0;i<4;i++){
    line(113+i*24,94,124+i*24,102,cream,3);
    line(124+i*24,102,113+i*24,110,cream,3);
  }
  for(let i=0;i<3;i++){
    line(134,278+i*18,182,285+i*18,ink,7);
    line(134,294+i*18,182,284+i*18,'#abe9ed',6);
  }
  for(let x of [94,219]){
    rect(x,172,7,137,ink);
    rect(x,172,3,137,cream);
  }
  plate(104,194,112,84,ink,ink,5);
  box(109,199,102,73,gold,4);
  rect(114,202,92,6,cream);
  rect(110,263,99,7,orange);
  arrows(155,213,5,ink);
  for(let x of [117,202])for(let y of [212,253])bolt(x,y);
  for(let a of [48,272])star(a,180,10,cream);
  print('向上施工',160,375,32,cream);
  print('遗 物 收 藏 包',160,402,16,'#bdeaff');
  for(let x=0;x<320;x+=2)rect(x,38,2,410,'rgba(255,255,255,'+(Math.sin(x*.09)*.045+.05)+')');
}
const foilSheet=surface(320,484);
const seam=Array.from({length:321},(_,x)=>62+Math.round(2*Math.sin(x*.23)+Math.sin(x*1.52)*2+Math.sin(x*.055)*3));
function packetFrame(t){
  const entering=phase==='sealed'?clamp((t-began)/370):1;
  const falling=phase==='reveal'?clamp((t-began)/650):0;
  const tilt=1-tear;
  pack.style.transform='translateY('+((1-entering)**3*45+falling*falling*128)+'%) scale('+
    (.5+.5*entering+.04*Math.sin(entering*Math.PI))+') rotateX('+(-tiltY*14*tilt)+'deg) rotateY('+(tiltX*19*tilt)+'deg) rotateZ('+(falling*13-3*tilt+Math.sin(t*.002)*tilt)+'deg)';
  pack.style.opacity=entering*(1-falling);
  use(foilSheet);
  pen.drawImage(packet,0,0);
  pen.globalCompositeOperation='screen';
  const slide=tiltX*125+tiltY*55+Math.sin(t*.0017)*32;
  const film=pen.createLinearGradient(-180+slide,0,470+slide,360);
  for(let i=0;i<=24;i++)film.addColorStop(i/24,'hsla('+(i*61)+',95%,60%,'+(.14+.22*Math.sin(i*.78)**2)+')');
  rect(0,0,320,484,film);
  const shine=pen.createLinearGradient(slide,0,slide+300,120);
  for(const [x,c] of [[0,'#ffffff00'],[.3,'#ffffff00'],[.45,'#e1ffff80'],[.49,'#fff2'],[.51,'#fff9'],[.53,'#fff1'],[1,'#ffffff00']])shine.addColorStop(x,c);
  rect(0,0,320,484,shine);
  pen.globalCompositeOperation='source-over';
  use(wrapper);
  pen.clearRect(0,0,480,678);
  pen.save();
  pen.translate(80,145);
  const cut=Math.round(320*tear);
  pen.beginPath();
  pen.moveTo(0,484);
  for(let x=0;x<=320;x+=4)pen.lineTo(x,484-(x%8));
  pen.lineTo(320,0);
  for(let x=320;x>=cut;x-=4)pen.lineTo(x,x%8);
  if(cut>0){
    pen.lineTo(cut,seam[cut]);
    for(let x=cut;x>=0;x--)pen.lineTo(x,seam[x]);
  }
  pen.closePath();
  pen.save();
  pen.clip();
  pen.drawImage(foilSheet,0,0);
  pen.restore();
  if(cut>0){
    for(let x=0;x<cut;x+=2){
      const d=(cut-x)/320;
      const drop=phase==='reveal'?clamp((t-began)/300):0;
      const lift=92*Math.pow(d,.85)+12*Math.sin(d*5)+drop*170;
      const shift=d*d*96+drop*150;
      rect(x,seam[x],2,3,cream);
      rect(x,seam[x]+3,2,4,color+'a0');
      pen.drawImage(foilSheet,x,0,2,seam[x],x+shift,-lift,2.5,seam[x]);
      if(d>.28)rect(x+shift,-lift,2,Math.max(1,seam[x]-2),'#fdf6ff55');
    }
    star(cut,seam[cut],8,cream);
  }else{
    const x=12+Math.round(4*Math.sin(t*.008));
    box(-16,44,56,36,ink,4);
    for(let i=0;i<2;i++){
      line(x-12+i*14,51,x-2+i*14,61,gold,4);
      line(x-2+i*14,61,x-12+i*14,71,gold,4);
    }
  }
  pen.restore();
}
const sparks=[];
function burst(x,y,n){
  for(let i=0;i<n;i++){
    const a=Math.random()*Math.PI*2,speed=75+Math.random()*innerHeight*.55;
    sparks.push({x,y,vx:Math.sin(a)*speed,vy:Math.cos(a)*speed-90,
      age:0,life:.35+Math.random()*.8,size:1+Math.floor(Math.random()*4),
      color:[cream,color,'#ffffff',gold][i%4]});
  }
}
function sparkleFrame(time,dt){
  if(fx.width!==innerWidth||fx.height!==innerHeight){
    fx.width=innerWidth;fx.height=innerHeight;
  }
  use(fx);
  pen.clearRect(0,0,fx.width,fx.height);
  if(['egg','opening','sealed','tearing','result','reveal'].includes(phase)){
    const x=innerWidth/2,y=innerHeight*.45;
    const r=Math.min(innerHeight*.49,innerWidth*.64);
    const glow=pen.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,color+(phase==='reveal'?'ee':'88'));
    glow.addColorStop(1,color+'00');
    rect(0,0,innerWidth,innerHeight,glow);
    if(phase==='result'||phase==='reveal'){
      const radius=Math.min(innerHeight*.39,innerWidth*.54,360);
      pen.save();
      pen.translate(x,y);
      pen.rotate(time*.00009);
      for(let i=0;i<20;i++){
        pen.rotate(Math.PI/10);
        const ray=pen.createLinearGradient(0,0,0,radius);
        ray.addColorStop(0,'#ffffff77');
        ray.addColorStop(1,'#ffffff00');
        pen.fillStyle=ray;
        pen.beginPath();
        pen.moveTo(0,0);pen.lineTo(-radius*.06,radius);pen.lineTo(radius*.06,radius);pen.fill();
      }
      pen.restore();
    }
    for(let i=0;i<22+tier*7;i++){
      const u=time*.00045+i*65;
      const angle=i*2.38+.08*Math.sin(u),dist=r*(.54+(i%9)*.044);
      const size=Math.round(6*Math.max(0,Math.sin(u*6))**5);
      if(size)star(x+Math.cos(angle)*dist,y+Math.sin(angle)*dist,size,i%3?color:cream);
    }
  }
  for(let i=sparks.length-1;i>=0;i--){
    const p=sparks[i];p.age+=dt;
    if(p.age>p.life){sparks.splice(i,1);continue}
    p.vy+=540*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
    star(p.x,p.y,Math.round(p.size*(1-p.age/p.life)*2),p.color);
  }
}
function finishTear(){
  if(phase!=='sealed')return;
  wake();tearStart=tear;setPhase('tearing');
  ripSound(.35);
}
function reveal(){
  makeCard(current);
  if(newFind)save.collection.push(current);
  save.pending=null;
  commit();
  setPhase('reveal');
  fanfare();
  burst(innerWidth/2,innerHeight*.38,80+tier*16);
}
function cardFrame(t){
  const u=phase==='reveal'?clamp((t-began)/870):1;
  const jump=u<1?(1-u)**2*35-42*Math.sin(Math.PI*u)*Math.exp(-u*1.6):0;
  const scale=.78+.22*u+.18*Math.sin(Math.PI*u)*Math.exp(-u*.4);
  const x=tiltX+.065*Math.sin(t*.0018),y=tiltY+.05*Math.cos(t*.0014);
  card.style.transform='translateY('+jump+'%) rotateY('+((u-1)*80+x*20)+'deg) rotateX('+(-y*17)+'deg) scale('+scale+')';
  card.style.setProperty('--x',x);
  card.style.setProperty('--y',y);
  card.style.setProperty('--px',(50+40*x+9*Math.sin(t*.0018))+'%');
  card.style.setProperty('--py',(50+38*y+12*Math.cos(t*.0017))+'%');
  card.style.opacity=clamp(u*5);
  const nodes=card.querySelectorAll('.gloss');
  if(nodes.length)nodes[0].style.opacity=.6+Math.min(.4,(Math.abs(x)+Math.abs(y))*.32);
}
function updateFlip(){
  $('flip').textContent=card.classList.contains('reverse')?'看正面':'看背面';
  card.setAttribute('aria-label',relics[current][0]+'，'+$('flip').textContent);
}
function flip(){
  if(phase!=='result')return;
  wake();
  card.classList.toggle('reverse');
  updateFlip();
  note(550,175,.18,'triangle');
}
$('flip').onclick=flip;
card.addEventListener('click',event=>{if(event.detail===0)flip()});
pack.addEventListener('click',event=>{if(event.detail===0)finishTear()});
function pointerPose(event){
  const bounds=$('focus').getBoundingClientRect();
  posX=clamp(2*(event.clientX-bounds.left)/bounds.width-1,-1,1);
  posY=clamp(2*(event.clientY-bounds.top)/bounds.height-1,-1,1);
}
for(const target of [pack,card]){
  target.onpointerdown=event=>{
    if(!event.isPrimary||event.button!==0||!['sealed','result'].includes(phase))return;
    const box=target.getBoundingClientRect();
    const ratio=(event.clientY-box.top)/box.height;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,start:tear,
      width:box.width,peeling:target===pack&&ratio<.34,moved:false};
    target.setPointerCapture(event.pointerId);
    wake();pointerPose(event);
  };
  target.onpointermove=event=>{
    if(!event.isPrimary)return;
    if(!drag||drag.id!==event.pointerId){pointerPose(event);return}
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(Math.hypot(dx,dy)>6)drag.moved=true;
    if(!drag.peeling){pointerPose(event);return}
    const fraction=clamp(drag.start+dx/(drag.width*.82));
    if(fraction<=tear)return;
    if(Math.floor(fraction*32)>Math.floor(tear*32)){
      ripSound(fraction-tear);
      burst(event.clientX,event.clientY,3);
    }
    tear=fraction;
    if(tear>.90)finishTear();
  };
  target.onpointerleave=()=>{if(!drag)posX=posY=0};
  target.onpointerup=event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const {moved,peeling}=drag;
    drag=null;
    if(event.pointerType!=='mouse')posX=posY=0;
    if(phase==='result'&&!moved)flip();
    if(phase==='sealed'&&peeling){
      if(tear>.68)finishTear();
      else $('hint').textContent=tear>0?'继续向右撕开  →':'按住封口，向右拖动  →';
    }
  };
  target.onpointercancel=()=>{drag=null;posX=posY=0};
}
function showShelf(){
  if(!['idle','result'].includes(phase))return;
  if(!examining){priorPhase=phase;priorID=current;priorNew=newFind}
  $('total').textContent=save.collection.length+' / 12'+(persist?'':' · 仅本次有效');
  $('shelf').replaceChildren();
  relics.forEach(([name,r],id)=>{
    const item=document.createElement('button');
    item.className='item';
    item.disabled=!save.collection.includes(id);
    const image=surface(60,60);
    drawRelic(id,image);
    item.append(image,document.createTextNode(item.disabled?'未收集':name));
    item.style.setProperty('--gold',tiers[r][1]);
    item.onclick=()=>{
      $('album').close();
      examining=true;
      selectRelic(id);makeCard(id);
      setPhase('result');
    };
    $('shelf').append(item);
  });
  $('album').showModal();
}
function returnToShelf(){
  examining=false;
  selectRelic(priorID);
  newFind=priorNew;
  if(priorPhase==='result')makeCard(current);
  setPhase(priorPhase);
  showShelf();
}
$('albumBtn').onclick=()=>examining?returnToShelf():showShelf();
$('close').onclick=()=>$('album').close();
$('album').onclick=e=>{if(e.target===$('album')){
  const r=$('album').getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('album').close();
}};
document.addEventListener('pointerdown',()=>document.body.classList.remove('keys'));
document.addEventListener('keydown',e=>{
  document.body.classList.add('keys');
  if($('album').open||e.repeat)return;
  if(e.key==='Escape'&&examining)returnToShelf();
  if(e.code==='Space'&&![card,$('flip'),$('sound'),$('albumBtn')].includes(e.target)){
    e.preventDefault();act();
  }
});
function frame(time){
  const dt=clamp((time-previous)/1000,0,.045);
  previous=time;
  const elapsed=Math.max(0,time-began);
  tiltX+=(posX-tiltX)*(1-Math.exp(-dt*12));
  tiltY+=(posY-tiltY)*(1-Math.exp(-dt*12));
  if(phase==='idle'||phase==='rolling'){
    if(phase==='rolling'||time<1800){
      for(let i=0;i<4;i++)simulate(dt/4);
    }
    siteFrame(time);
    machine(time,elapsed,phase==='rolling',style);
    if(phase==='rolling'&&elapsed>1480)setPhase('egg');
  }
  if(phase==='egg'||phase==='opening'){
    shellFrame(time-began);
    if(phase==='opening'&&time-began>560)setPhase('sealed');
  }
  if(phase==='tearing'){
    const was=tear;
    tear=tearStart+(1-tearStart)*clamp((time-began)/(145+310*(1-tearStart)));
    if(Math.floor(was*14)<Math.floor(tear*14))ripSound(.17);
    if(tear>.9999){tear=1;reveal()}
  }
  if(!pack.hidden)packetFrame(time);
  if(!card.hidden){
    cardFrame(time);
    if(phase==='reveal'&&time-began>900)setPhase('result');
  }
  sparkleFrame(time,dt);
  requestAnimationFrame(frame);
}
function refreshSite(){
  resize();siteFrame(0);machine(0,0,false,0);
}
window.addEventListener('resize',refreshSite);
refreshSite();soundIcon();commit();
if(save.pending!==null){
  selectRelic(save.pending);
  newFind=!save.collection.includes(current);
  setPhase('egg');
}else setPhase('idle');
document.fonts.load('16px Pixel').then(()=>{paintPacket();refreshSite()});
paintPacket();
requestAnimationFrame(frame);
