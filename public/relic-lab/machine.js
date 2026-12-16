const enamel=[
  ['#fff7ca','#ffcf42','#f29228','#b94724'],
  ['#fff2d7','#ff8563','#ed4c45','#a1273f'],
  ['#e3ffed','#4ee2c9','#14aaa5','#20648a'],
  ['#fff1f6','#bea1ff','#8464d6','#4c388e'],
  ['#ebfffb','#64cbff','#418deb','#2a4795']
];
function capsule(index,r=12){
  const sprite=surface(2*r+3,2*r+3);
  use(sprite);
  const [light,bright,base,dark]=enamel[index];
  const c=r+1;
  dot(c,c,r,ink);
  dot(c,c,r-1,base);
  for(let y=1-r;y<r;y++){
    const dx=Math.floor(Math.sqrt((r-.7)**2-y*y));
    const stripe=Math.round(r*.08*(1-y/r));
    if(y>=stripe)rect(c-dx,c+y,2*dx+1,1,y>r*.67?'#7b8ba5':'#c0e0e5');
    if(y>=0&&y<r*.15)rect(c-dx,c+y,dx*2+1,1,ink);
    if(y<-1&&dx>3)rect(c-dx+1,c+y,Math.max(1,dx*1.52),1,bright);
    if(y>r*.16&&y<r*.64&&dx>3)rect(c-dx+2,c+y,dx*1.1,1,'#fff3d6');
    if(y<0)rect(c+dx-1,c+y,2,1,dark);
  }
  line(c-r*.59,c-r*.46,c-r*.32,c-r*.68,light,Math.max(2,Math.round(r*.16)));
  box(c+r*.15,c-r*.68,r*.16,r*.16,light,1);
  return sprite;
}
const sprites=enamel.map((_,i)=>capsule(i));
const balls=[];
const ballRng=seeded(372);
for(let row=0;row<3;row++){
  const count=[5,4,5,3][row];
  for(let i=0;i<count;i++)balls.push({
    x:(i-(count-1)/2)*24,y:153-row*21-ballRng()*3,
    vx:0,vy:0,angle:(ballRng()-.5)*2,spin:0,style:(i+row*2)%5
  });
}
function stir(){
  for(const b of balls){
    b.vx=(Math.random()-.5)*185;
    b.vy=-90-Math.random()*190;
    b.spin=(Math.random()-.5)*19;
  }
}
function simulate(dt){
  for(const b of balls){
    b.vy+=530*dt;
    b.y+=b.vy*dt;
    b.x+=b.vx*dt;
    b.angle+=b.spin*dt;
    b.spin*=Math.exp(-dt*2);
  }
  for(let pass=0;pass<4;pass++){
    for(let i=0;i<balls.length;i++){
      const b=balls[i];
      for(let j=i+1;j<balls.length;j++){
        const o=balls[j],x=o.x-b.x,y=o.y-b.y;
        const d=Math.hypot(x,y)||.01;
        if(d>=23.4)continue;
        const nx=x/d,ny=y/d,shift=(23.4-d)/2;
        b.x-=nx*shift;
        b.y-=ny*shift;
        o.x+=nx*shift;
        o.y+=ny*shift;
        const impulse=Math.min(0,((o.vx-b.vx)*nx+(o.vy-b.vy)*ny)*.72);
        b.vx+=impulse*nx;
        b.vy+=impulse*ny;
        o.vx-=impulse*nx;
        o.vy-=impulse*ny;
      }
      if(b.y>153){
        b.y=153;
        b.vy=-Math.abs(b.vy)*.35;
        b.vx*=.93;
      }
      if(b.y<93){b.y=93;b.vy=Math.abs(b.vy)*.65}
      if(Math.abs(b.x)>48){b.x=Math.sign(b.x)*48;b.vx*=-.65}
    }
  }
}
function bolt(x,y){
  dot(x,y,2,ink);
  rect(x-1,y-1,3,3,'#8b9aa4');
  rect(x-1,y-1,2,1,cream);
  rect(x-1,y,3,1,'#42576a');
}
function machine(t,elapsed,rolling,style){
  const wobble=rolling&&elapsed<990?Math.sin(elapsed*.057)*1.6:0;
  pen.save();
  pen.translate(mid+Math.round(wobble),origin);
  for(const dir of [-1,1]){
    const a=dir*51;
    plate(a-13,247,26,14,'#42526a');
    rect(a-9,256,18,2,'#273247');
    plate(dir*69-6,93,12,71,'#c1702c');
    for(let i=0;i<5;i++)rect(dir*69-4,99+i*12,8,3,ink);
  }
  plate(-69,68,138,108,'#e78228',ink,6);
  plate(-64,75,128,96,'#234361',ink,4);
  rect(-60,79,120,87,gradient(79,87,['#21455f','#427f99','#213752']));
  for(let i=0;i<4;i++){
    rect(-49+i*31,81,3,84,'#5290a044');
    line(-49+i*31,81,-22+i*31,166,'#8bd7d322',2);
  }
  for(const b of balls){
    pen.save();
    pen.translate(Math.round(b.x),Math.round(b.y));
    pen.rotate(b.angle);
    pen.drawImage(sprites[b.style],-13,-13);
    pen.restore();
  }
  rect(-60,80,120,85,'#40cce30a');
  for(let y=0;y<84;y++){
    rect(-59,80+y,3,1,'#ebffff8a');
    rect(55,80+y,3,1,'#15254066');
    if(y<66){
      rect(-15-y*.64,80+y,12,1,'#edfffb36');
      rect(1-y*.64,80+y,4,1,'#edfffb42');
    }
    if(y>19)rect(63-y*.55,80+y,8,1,'#f5fff322');
  }
  rect(-55,83,2,26,'#c8ffffac');
  rect(-55,112,2,6,'#e1ffff96');
  rect(52,134,1,21,'#e1ffff96');
  for(let x of [-68,64]){
    rect(x,82,4,81,gold);
    rect(x,82,1,81,cream);
  }
  // Cap, enamel sign and running lights
  plate(-57,35,114,24,'#e4832a',ink,6);
  rect(-50,37,100,4,cream);
  for(let dir of [-1,1]){
    plate(dir*49-8,28,16,14,'#bb3935');
    box(dir*49-5,30,10,7,Math.sin(t*.005+dir)>0?'#ff7542':'#e65637',2);
    rect(dir*49-3,31,3,3,cream);
    rect(dir*49-9,38,18,3,ink);
  }
  plate(-74,40,148,40,orange,ink,6);
  box(-71,42,142,33,gold,4);
  rect(-67,42,134,2,'#fff295');
  plate(-61,45,122,28,'#24394b');
  rect(-57,47,114,1,'#64707a');
  for(let i=0;i<5;i++)print('遗物扭蛋机'[i],(i-2)*19,59,16,'#fff5c7');
  for(let i=0;i<3;i++){
    for(const a of [-66,66]){
      dot(a,50+i*9,3,'#ad502d');
      dot(a,50+i*9,2,(Math.floor(t/170)+i)%3===0?'#fffed9':'#ffad3a');
      rect(a-1,49+i*9,1,1,cream);
    }
  }
  for(const x of [-54,54])star(x,59,3,gold);
  for(const [x,y,phase] of [[-77,94,0],[79,114,1],[48,93,2],[-46,135,3],[85,104,4],[-83,104,2]]){
    const r=Math.floor(2.6+Math.sin(t*.004+phase*4)*2.5);
    if(r>0)star(x,y,r,'#fffdda');
  }
  // Skirt, dispenser, dial and spring elevator tray
  plate(-72,165,144,88,orange,ink,5);
  box(-70,168,140,78,gold,3);
  rect(-69,179,138,3,'#ffdf78');
  rect(-68,181,4,61,'#ffdc6c');
  rect(61,180,6,64,'#ed902b');
  plate(-75,162,150,15,'#4c5e70');
  rect(-71,164,142,2,'#92adad');
  rect(-70,172,140,3,'#2d364b');
  for(const x of [-68,68])bolt(x,169);
  rect(-58,166,116,6,ink);
  stripes(-58,166,116,6,'#ffb735');
  for(let x of [-63,63])for(let y of [185,239])bolt(x,y);
  plate(1,186,56,53,'#b96023',ink,4);
  plate(4,188,50,47,'#152238',ink);
  rect(8,192,42,34,gradient(192,34,['#0d1930','#28445c']));
  for(let x of [10,45])rect(x,193,2,32,'#546579');
  for(let y of [198,204,210])rect(16,y,26,1,'#334c62');
  if(rolling&&elapsed>=890){
    const a=Math.min(1,(elapsed-890)/490);
    const bounce=a<.38?25*(a/.38)**2:25-9*Math.abs(Math.sin((a-.38)/.62*Math.PI*2))*(1-a)/.62;
    pen.save();
    pen.beginPath();
    pen.rect(5,191,48,43);
    pen.clip();
    pen.translate(29,188+bounce);
    pen.rotate(6*a);
    pen.drawImage(sprites[style],-14,-14,28,28);
    pen.restore();
  }
  plate(3,224,52,14,'#f7962f');
  rect(6,226,46,2,cream);
  arrows(28,227,1,ink);
  dot(-28,212,28,'#ba5724',26);
  dot(-28,210,27,ink);
  dot(-28,210,24,'#6e8390');
  dot(-28,208,23,'#fff0b4');
  dot(-28,210,21,ink);
  dot(-28,210,18,'#b72e33');
  dot(-28,207,16,'#fc5941');
  dot(-30,204,12,'#ff7951');
  pen.save();
  pen.translate(-28,209);
  pen.rotate(rolling?Math.PI*2*Math.min(1,elapsed/820):-.33+.045*Math.sin(t*.005));
  plate(-21,-6,42,13,'#e0352f');
  rect(-18,-4,36,5,'#ff8051');
  rect(-16,-4,29,2,'#ffe799');
  pen.restore();
  plate(-74,245,148,11,'#344459');
  rect(-70,247,140,2,'#7998a3');
  for(let i=-4;i<=4;i++)rect(i*6-2,250,4,2,ink);
  for(const x of [-67,67])bolt(x,250);
  pen.restore();
}
