const tiers=[
  ['常备','#8cf7e3','#118292','#093355'],
  ['精工','#93dfff','#3465c2','#18294f'],
  ['特级','#ffbaf3','#9d51ce','#3b235f'],
  ['传世','#ffe779','#f07f30','#592147']
];
const relics=[
  ['旧安全帽',0,'每周目前三栋建筑交付时，额外获得一笔开工资金。','交付补给'],
  ['防滑手套',0,'每栋楼首次触底失误时，保留当前连击。该次判定仍为失误。','连击保护'],
  ['回乡车票',0,'解锁新阶段后，回到旧阶段交付的第一栋建筑会发放额外奖励。','回补奖励'],
  ['验收清单',0,'每阶段首次交付建筑时，可从金币和经验中自选一份额外奖励。','交付选择'],
  ['折痕图纸',1,'每周目前三次购买常规技能，自动享受折扣。','技能折扣'],
  ['备用弹簧',1,'每栋新楼首次手动弹射时，获得额外高度，最高可达建筑顶层。','开工助力'],
  ['工具借用证',1,'每周目可免费购买一次开局已解锁的基础技能。','首次免费'],
  ['旧施工日志',1,'回到上周目最远阶段前，每阶段首次交付建筑都能获得追赶补给。','进度追赶'],
  ['领班哨子',2,'解锁自动施工后，本周目招募第一支施工队所需的金币减少。','招募优惠'],
  ['验收印章',2,'每周目可在竣工选择天赋时，重新抽取一次候选天赋。','天赋重抽'],
  ['校准怀表',3,'装备期间，电梯触底时的有效点击时间延长，更容易接上连击。','触底容错'],
  ['测绘罗盘',3,'每阶段首栋建筑到达指定高度时，额外获得一次突破奖励。每个高度只结算一次。','高度突破']
];
function drawRelic(id,target){
  use(target);
  pen.clearRect(0,0,60,60);
  const brass='#e99732', rust='#914125', light='#fff3b4', blue='#397aaa', aqua='#8be8ec',red='#e74e35';
  const metal='#a3cad1',dark='#375078';
  const check=(x,y)=>{line(x,y,x+3,y+3,'#1d8a6d',2);line(x+3,y+3,x+9,y-4,'#1d8a6d',2)};
  const handle=(x,y)=>{dot(x,y,6,ink);dot(x,y,4,gold);dot(x,y,2,dark)};
  pen.save();
  pen.translate(30,30);
  pen.rotate([-.16,.16,-.28,.17,-.18,.28,-.19,-.22,-.24,.21,.18,-.22][id]);
  pen.translate(-30,-30);
  switch(id){
    case 0:
      dot(29,32,20,ink);
      dot(29,32,18,brass);
      dot(25,30,14,gold);
      plate(25,10,10,25,brass);
      rect(27,12,4,19,'#ffdf59');
      rect(12,28,35,15,brass);
      rect(12,28,25,13,gold);
      line(15,24,20,18,light,3);
      rect(12,29,3,5,light);
      rect(40,28,5,2,rust);
      rect(40,32,5,2,rust);
      plate(5,37,50,10,brass,ink,3);
      rect(8,39,42,3,gold);
      rect(9,39,16,2,light);
      rect(37,43,14,2,rust);
      arrows(29,25,1,ink);
      break;
    case 1:
      for(let i=0;i<4;i++){
        const top=[16,10,8,12][i];
        plate(12+i*8,top,10,top<12?29:26,orange);
        rect(14+i*8,top+2,4,15,gold);
        rect(14+i*8,top+4,6,3,rust);
      }
      box(12,26,34,19,ink);
      box(14,26,29,17,brass);
      rect(14,27,26,9,gold);
      line(44,31,50,22,ink,8);
      line(39,34,49,24,gold,6);
      plate(12,40,33,11,blue);
      rect(15,42,24,2,aqua);
      for(let i=0;i<5;i++)rect(15+i*5,45,2,4,dark);
      arrows(26,28,1,rust);
      break;
    case 2:
      plate(4,13,52,33,red);
      rect(6,18,48,23,light);
      for(let i=16;i<43;i+=4)rect(41,i,1,2,rust);
      plate(14,19,20,17,blue);
      rect(17,22,14,6,aqua);
      rect(23,22,2,6,ink);
      rect(17,30,3,2,gold);
      rect(28,30,3,2,gold);
      line(18,35,14,39,ink,2);
      line(29,35,33,39,ink,2);
      for(let i=20;i<39;i+=3)rect(45,i,6,i%2?1:2,red);
      break;
    case 3:
      plate(11,9,38,45,rust);
      rect(15,13,30,36,light);
      plate(21,6,18,11,metal);
      rect(25,10,9,2,dark);
      for(let j of [23,33,43]){
        check(17,j);
        rect(30,j-1,11,2,dark);
      }
      break;
    case 4:
      plate(9,11,43,40,blue);
      rect(12,14,37,33,'#449bc4');
      for(let i=15;i<49;i+=5)rect(i,15,1,31,'#5cbed4');
      for(let i=16;i<46;i+=5)rect(12,i,36,1,'#5cbed4');
      for(let i of [18,26,34])rect(i,21,2,22,cream);
      for(let i of [21,28,35,41])rect(18,i,18,2,cream);
      line(18,21,26,14,cream,2);
      line(26,14,34,21,cream,2);
      for(let i of [6,44]){
        plate(i,9,11,44,metal);
        rect(i+2,12,3,34,light);
        dot(i+5,48,4,ink);
        dot(i+5,48,2,aqua);
      }
      break;
    case 5:
      for(let y=10;y<43;y+=9){
        line(14,y+3,42,y+7,ink,7);
        line(15,y+5,43,y+9,dark,3);
      }
      for(let y=10;y<47;y+=9){
        line(13,y+3,41,y-3,ink,7);
        line(14,y+4,42,y-2,metal,4);
        line(15,y+4,43,y-2,'#f1ffef',2);
      }
      for(const y of [5,46]){
        plate(10,y,40,9,brass);
        rect(14,y+2,26,2,light);
      }
      break;
    case 6:
      plate(5,14,50,34,light);
      rect(7,16,46,8,'#249485');
      plate(24,7,12,15,brass);
      rect(27,11,6,6,cream);
      rect(10,27,17,16,blue);
      line(12,38,21,29,cream,3);
      dot(22,31,4,cream);
      rect(23,26,4,5,blue);
      for(let i=0;i<3;i++)rect(31,28+5*i,18-4*i,2,dark);
      break;
    case 7:
      plate(11,7,39,47,rust);
      rect(13,45,35,6,light);
      plate(10,6,39,42,'#ba5533');
      rect(16,9,3,36,rust);
      rect(21,9,24,2,'#f58643');
      rect(23,17,18,15,gold);
      arrows(31,20,1,rust);
      rect(25,36,14,2,cream);
      rect(33,46,6,9,red);
      break;
    case 8:
      handle(11,24);
      plate(17,16,38,14,brass);
      rect(21,18,29,3,light);
      rect(35,16,6,5,ink);
      dot(21,31,14,ink);
      dot(21,31,12,brass);
      dot(20,29,10,gold);
      dot(19,30,7,rust);
      dot(19,30,5,orange);
      star(17,28,3,cream);
      rect(34,25,18,2,rust);
      break;
    case 9:
      plate(22,12,16,26,rust);
      rect(25,17,3,18,'#e69144');
      dot(30,16,11,ink);
      dot(30,16,9,'#bb4932');
      dot(28,14,6,'#f66f40');
      rect(25,10,6,2,cream);
      plate(12,34,36,12,brass);
      rect(15,36,29,3,light);
      plate(8,42,44,10,red);
      rect(11,44,38,2,'#ff9163');
      break;
    case 10:
    case 11:
      handle(30,9);
      dot(30,33,22,ink);
      dot(30,33,20,brass);
      dot(29,32,19,light);
      dot(30,33,17,ink);
      dot(30,33,15,id===10?'#f3dda1':dark);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        rect(29+13*Math.sin(a),32+13*Math.cos(a),2,2,id===10?rust:light);
      }
      if(id===10){
        line(29,32,23,25,dark,3);
        line(30,32,38,27,ink,2);
      }else{
        for(let i=0;i<13;i++){
          rect(30-i*.33,20+i,1+i*.67,1,red);
          rect(30-i*.33,46-i,1+i*.67,1,aqua);
        }
        line(20,33,40,33,cream);
      }
      dot(30,33,2,ink);
      star(14,20,4,'#fffdef');
  }
  pen.restore();
}
function makeCard(id){
  const [title,tier,effect,category]=relics[id];
  const [grade,bright,hue,deep]=tiers[tier];
  const card=$('card');
  card.classList.remove('reverse');
  card.style.setProperty('--glow',bright+'80');
  $('stage').style.setProperty('--gold',bright);
  $('cardName').textContent=$('backName').textContent=title;
  $('effect').textContent=effect;
  $('kind').textContent=grade+' · '+category;
  card.querySelector('.serial').textContent='BU — '+String(id+1).padStart(2,'0')+' / 12';
  const rng=seeded(841+id);
  const layer=name=>{
    use(card.querySelector('.'+name));
    pen.clearRect(0,0,160,226);
  };
  layer('art');
  rect(0,0,160,226,gradient(0,190,[deep,hue,bright,deep]));
  for(let i=0;i<92;i++)rect(5+rng()*150,4+rng()*146,1,1,'#ffffff99');
  for(let j=0;j<2;j++){
    for(let x=0;x<160;){
      const h=Math.floor(23+rng()*50),w=Math.floor(9+rng()*17);
      rect(x,176-h,w,h,j?deep:hue);
      rect(x+1,175-h,w,2,bright);
      if(rng()<.45)rect(x+4,166-h,1,11,deep);
      for(let y=181-h;y<175;y+=6){
        for(let a=x+3;a<x+w-2;a+=5)if(rng()<.55)rect(a,y,2,3,bright+'aa');
      }
      x+=w+1;
    }
  }
  layer('blueprint');
  for(let i=0;i<96;i++){
    const a=i*Math.PI/48;
    const r=i%4?60:66;
    line(80+Math.sin(a)*57,93+Math.cos(a)*57,80+Math.sin(a)*r,93+Math.cos(a)*r,bright+'ad');
  }
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    line(80+Math.sin(a)*64,93+Math.cos(a)*64,80+Math.cos(a)*64,93-Math.sin(a)*64,'#fffcdf66');
  }
  for(let i=0;i<14;i++)star(12+rng()*135,22+rng()*130,1+Math.floor(rng()*3),cream);
  layer('object');
  const art=pen;
  drawRelic(id,$('mini'));
  art.drawImage($('mini'),23,36,114,114);
  layer('border');
  for(const [inset,color] of [[2,bright],[5,deep],[7,bright]]){
    for(const y of [inset,225-inset])rect(inset+4,y,152-inset*2,1,color);
    for(const x of [inset,159-inset])rect(x,inset+4,1,218-inset*2,color);
  }
  rect(8,169,144,49,deep);
  rect(8,168,144,2,bright);
  for(const x of [10,149])for(const y of [10,215])star(x,y,5,cream);
  for(let i=0;i<=tier;i++)star(80-tier*6+i*12,17,4,bright);
  for(const x of [14,144])for(let i=0;i<3;i++)rect(x,178+i*6,2,3,bright);
}
