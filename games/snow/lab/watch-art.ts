import {disk,dot,halo,stroke,poly,type C} from '../island/pixels';
import {abs,clamp,cos,ease,hash,mix,noise,round,sin} from './math';
import {skebob} from '../island/skebob';
import {pathLight} from '../island/path-light';
import {nightSea,squall} from './squall';
let launch3d:typeof import('./launch3d').launch3d|undefined;
let loading=false;
import {courseAt,reefs,leg,halfWidth,swell} from './lifeboat';
import {keeper,inlet,relay,type Watch} from './watch';
import type {World} from './world';

const ink='#201d37',brass='#cf7639',gold='#ffc35a',light='#fff9cd',red='#ee4943';
function fisherman(g:C,x:number,y:number,t:number,hurt:boolean){
  g.save();g.translate(round(x),round(y));
  disk(g,'#30173666',0,0,16,5);
  for(const s of [-1,1]){
    dot(g,ink,s*5-4,-15,8,15);dot(g,'#435276',s*5-3,-14,5,10);
    dot(g,ink,s*6-4,-5,9,6);dot(g,'#73504e',s*6-3,-4,7,2);
  }
  g.translate(0,hurt?6+round(sin(t*3)):round(sin(t*2)));g.rotate(hurt?-.16:0);
  dot(g,ink,-11,-32,23,22);dot(g,brass,-9,-30,19,18);dot(g,gold,-8,-30,14,15);
  for(const s of [-1,1]){
    dot(g,ink,s*11-4,-29,8,15);dot(g,s===1?brass:gold,s*11-3,-28,6,11);
    disk(g,'#bd7051',s*11,-15,3,3);dot(g,light,s*11-3,-21,6,2);
    dot(g,ink,s*5-3,-19,7,6);dot(g,brass,s*5-2,-18,5,4);
  }
  dot(g,'#fef5d6',-13,-20,10,5);dot(g,hurt?red:'#95b8cb',-10,-19,3,3);
  disk(g,ink,0,-38,12,12);disk(g,'#d38259',0,-37,10,10);
  disk(g,'#a09aa8',0,-30,10,7);disk(g,'#fff0cf',-2,-30,8,6);
  dot(g,'#71414a',-3,-31,7,2);
  for(const s of [-1,1]){
    dot(g,ink,s*5-2,-38,3,hurt||t%3<.16?1:4);
    dot(g,'#faf0ce',s*5-3,-40,5,2);dot(g,light,s*4-4,-32,8,2);
  }
  dot(g,'#a84944',-2,-36,5,5);dot(g,'#ffb174',-2,-36,4,3);
  disk(g,ink,0,-45,13,7);disk(g,'#9b342e',0,-46,11,6);
  for(let i=-9;i<10;i+=3)dot(g,red,i,-50+abs(i)*.27,2,7);
  dot(g,ink,-14,-46,28,5);dot(g,'#ff7146',-12,-46,23,3);
  g.restore();
}
export function watchArt(c:C,f:C,w:World,m:Watch){
  const t=w.time;
  if(abs(w.x-keeper.x)<720&&abs(w.y-keeper.y)<500){
    const x=keeper.x-35,y=keeper.y;
    c.save();c.translate(x,y);c.rotate(-.43);
    disk(c,'#230f344f',0,0,43,14);
    for(const [dy,col] of [[0,ink],[-3,'#9b3b37'],[-7,'#eb6951'],[-10,light]] as const){
      poly(c,col,[-49,dy-9],[-30,dy-17],[32,dy-14],[40,dy-6],[30,dy+5],[-25,dy+4]);
    }
    disk(c,'#5e3937',-3,-17,37,8);disk(c,'#2d2535',-3,-18,33,6);
    for(let i=-24;i<=20;i+=20)dot(c,'#d98b59',i,-24,7,13);
    stroke(c,ink,-39,-23,14,-3,3);stroke(c,gold,-39,-23,14,-3,2);
    c.restore();
    if(m.stage==='tow'){
      const {x:u,y:v}=m.raft;
      stroke(c,ink,u,v-6,w.x,w.y-8,2);stroke(c,gold,u,v-7,w.x,w.y-9);
      const g=w.y<v?f:c;
      disk(g,'#cbfff3',u,v,21+2*sin(4*t),5);
      g.save();g.translate(round(u),round(v+sin(5*t)*2));g.scale(.79,.79);
      fisherman(g,0,9,t,true);
      disk(g,ink,0,-1,22,6);disk(g,red,0,-2,21,5);
      for(const s of [-1,1])dot(g,light,s*12-3,-6,6,9);
      g.restore();
    }else if(m.initial)fisherman(w.y<keeper.y?f:c,keeper.x,keeper.y,t,true);
    else if(m.stage==='pass')fisherman(w.y<inlet.y?f:c,inlet.x+21,inlet.y-25,t,false);
    if(m.initial&&m.stage!=='tow'){
      const sx=x-18;
      halo(c,sx,y-12,31,'#ff43239a');
      dot(c,ink,sx-3,y-17,7,17);dot(c,red,sx-2,y-17,4,14);disk(c,light,sx,y-17,3,4);
      for(let i=0;i<42;i++){
        const a=(i/42+t*.33)%1,px=sx+a*42+10*sin(7*a+t)*a,py=y-19-a*125;
        c.globalAlpha=(1-a)*.64;
        disk(c,i%3?'#ed394a':'#ff964b',px+hash(i,8)*14,py,3+a*16,3+a*12);
      }
      c.globalAlpha=1;
    }
  }
  if(abs(w.x-relay.x)<620&&abs(w.y-relay.y)<440){
    const x=relay.x,y=relay.y;
    for(const s of [-1,1]){
      stroke(c,ink,x+24,y-94,x+24+s*13,y,3);
      stroke(c,'#a5bac6',x+23,y-94,x+23+s*13,y);
      stroke(c,'#3b3c58',x+24,y-74,x+24+s*56,y);
      for(let i=0;i<6;i++)stroke(c,i%2?light:red,x+24-s*i*2,y-87+i*14,x+24+s*(i+1)*2,y-73+i*14,2);
    }
    dot(c,ink,x+21,y-115,6,31);dot(c,light,x+22,y-112,2,23);
    for(let i=0;i<3;i++)dot(c,ink,x+9-i*2,y-93+i*4,32+i*4,2);
    if(sin(t*5)>0){halo(c,x+24,y-114,15,'#ff280887');disk(c,red,x+24,y-114,3)}
    const on=m.running||m.powered,shake=m.running?round(sin(t*44)):0;
    c.save();c.translate(x,y+shake);
    disk(c,'#271a3866',0,0,31,9);
    for(const s of [-21,18]){
      dot(c,ink,s-3,-10,9,13);dot(c,'#767890',s,-7,4,8);
    }
    dot(c,ink,-28,-35,57,32);dot(c,brass,-26,-33,53,27);
    dot(c,gold,-26,-33,53,19);dot(c,light,-24,-33,49,2);
    dot(c,ink,-23,-29,22,22);disk(c,'#5a677c',-12,-18,9);
    for(let i=0;i<5;i++){
      const a=i*1.257+(on?t*10:0);
      stroke(c,ink,-12,-18,-12+cos(a)*7,-18+sin(a)*7,2);
    }
    dot(c,ink,2,-28,22,13);
    for(let i=0;i<5;i++)dot(c,i<5*(m.powered?1:m.charge)?'#71ffca':'#434664',4+4*i,-26,3,9);
    for(let i=0;i<3;i++)dot(c,ink,4+i*7,-12,4,4);
    if(on)halo(c,14,-22,27,'#65ffda68');
    if(m.jam>0&&!m.powered){
      dot(c,ink,-24,-44,48,6);dot(c,red,-23,-43,46*m.jam,4);
      for(let j=0;j<9;j++){
        const s=(t*2+hash(j,8))%1;
        dot(c,j%2?light:gold,15+sin(j*3)*28*s,-23-29*s+25*s*s,2,2);
      }
    }
    c.restore();
  }
}

function launch(c:C,x:number,y:number,t:number,size:number,elapsed:number){
  c.save();c.translate(round(x),round(y+sin(t*3)*1.6));c.scale(size,size);
  disk(c,'#10173596',0,1,29,5);
  for(let i=0;i<30;i++){
    const u=(hash(i,18)+t*.65)%1;
    dot(c,i%2?'#aaf4ff':'#54c7dc',-16-45*u,(i%2?1:-1)*u*hash(i,9)*9,3+i%6,1);
  }
  // The same open rescue boat, seen broadside as it reaches the wharf.
  stroke(c,ink,-33,-14,31,-16,4);
  stroke(c,'#ad6453',-32,-13,30,-15,2);
  dot(c,ink,-38,-15,8,13);dot(c,'#617086',-37,-14,6,6);
  dot(c,ink,-30,-38,2,27);dot(c,light,-29,-38,1,24);
  for(let i=0;i<14;i++){
    const v=-37+sin(i*.33+t*5)*i*.12;
    dot(c,red,-30-i,v,1,7);dot(c,light,-30-i,v+3,1,2);
  }
  for(let i=0;i<3;i++){
    const u=-22+i*12;
    dot(c,ink,u-5,-19,11,11);dot(c,[gold,'#4fc9cb',red][i],u-4,-18,9,10);
    disk(c,ink,u,-23,6);disk(c,['#ffd588','#a66350','#ed9561'][i],u,-23,5);
    dot(c,ink,u-6,-29,12,5);dot(c,[gold,'#4fc9cb',red][i],u-5,-29,10,4);
    dot(c,light,u-4,-26,9);dot(c,ink,u,-23,1,2);dot(c,ink,u+3,-23,1,2);
    if(i===2&&elapsed>4){
      const hand=u+8+sin(t*6)*2;
      stroke(c,ink,u+4,-17,hand,-25,3);stroke(c,gold,u+5,-17,hand+1,-25,2);
    }
  }
  poly(c,ink,[-34,-12],[14,-14],[35,-17],[29,-6],[22,0],[-27,0]);
  poly(c,'#bf3030',[-31,-10],[30,-14],[23,-3],[-27,-2]);
  stroke(c,'#ff6948',-31,-10,30,-14,3);stroke(c,light,-32,-12,32,-16,2);
  for(let i=0;i<3;i++){
    disk(c,ink,-23+i*14,-8,4);disk(c,'#8e9ba8',-23+i*14,-8,2);
  }
  halo(c,27,-16,13,'#ffcb669a');disk(c,light,27,-16,2);
  c.restore();
}

function survivor(g:C,x:number,y:number,t:number,i:number){
  g.save();g.translate(round(x),round(y+sin(t*4+i)*1.5));
  const coat=['#ffc14b','#6ce5d2','#ff7750'][i];
  const skin=['#feaf6f','#a66350','#ed9561'][i];
  const wave=sin(t*6+i)*.5;
  stroke(g,ink,4,-3,9+wave*7,-15,4);stroke(g,coat,5,-3,10+wave*7,-15,2);
  disk(g,skin,11+wave*7,-15,2);
  disk(g,ink,0,-10,6);disk(g,skin,0,-10,5);
  for(const s of [-1,1])dot(g,ink,2*s,-10,1,2);
  dot(g,ink,-6,-16,13,5);dot(g,coat,-5,-16,11,4);dot(g,light,-5,-13,10);
  dot(g,coat,-4,-7,9,6);disk(g,ink,0,0,11,4);disk(g,red,0,0,10,3);
  for(const j of [-7,3])dot(g,light,j,-2,4,5);
  g.restore();
}

function rescueBoat(c:C,x:number,y:number,w:World,flash:number){
  const b=w.watch!.boat,t=w.time;
  c.save();c.translate(round(x),round(y));
  const zoom=clamp(c.canvas.height/304,1.16,1.55);
  c.scale(zoom,zoom);
  disk(c,'#03122e88',0,5,18,19);
  if(!loading){loading=true;void import('./launch3d').then(m=>{launch3d=m.launch3d})}
  const model=launch3d?.(c,b,flash);
  c.rotate(b.yaw*.8);
  if(!model){
  for(const [d,color] of [[0,ink],[2,'#ee593d'],[4,light],[6,'#733845'],[7,'#40334a']] as const){
    const s=15-d;
    poly(c,color,[0,-32+d*1.6],[s,-12+d],[s,21-d],[-s,21-d],[-s,-12+d]);
  }
  for(let j=0;j<4;j++)dot(c,'#b46c48',-8,-10+j*8,17,3);
  dot(c,ink,-6,16,13,9);dot(c,'#9194ab',-4,17,9,4);
  disk(c,light,0,-22,3);halo(c,0,-22,19,'#ffb74fa1');
  for(const s of [-1,1])dot(c,s<0?red:'#60ffc1',s*13-1,-10,3,7);
  }
  halo(c,0,-22-b.pitch*17,23,'#ffb63e94');
  for(const s of [-1,1]){
    halo(c,s*13,-14,9,s>0?'#62ffd973':'#ff343475');
    for(let i=0;i<48;i++){
      const u=(hash(i,2)+t*1.68)%1;
      const power=b.speed*.085+b.spray+Math.max(0,s*b.roll);
      const h=power*hash(i,s)*23;
      c.globalAlpha=clamp((1-u)*power);
      dot(c,i%2?'#ffffff':'#9ce5ff',s*(14+u*h),-5+u*39-4*u*(1-u)*h,1+i%2,2);
    }
    c.globalAlpha=1;
  }
  c.translate(-b.roll*9,-4+b.pitch*7);
  for(let i=0;i<b.rescued;i++){
    const x=(i-1)*7;
    disk(c,ink,x,11,4);disk(c,'#eda264',x,11,3);dot(c,[gold,'#4fc9cb',red][i],x-3,7,7,3);
  }
  skebob(c,0,5,t,b.rope?'speak':'helm',b.velocity<0?-1:1,.37);
  c.restore();
}

type View=ReturnType<typeof nightSea>;
function headland(c:C,v:View,w:World,index:number,side:number){
  const r=reefs[index],z=r.at*leg-v.origin;
  if(z>80||z< -13)return;
  const seed=index*19+side*7,t=w.time;
  const edge=r.x+side*r.gap;
  const scale=v.scale(z),size=v.range/halfWidth*scale;
  const water=v.base(z),start=v.px(edge,z);
  if(water>c.canvas.height+size*10)return;
  const wash=swell(edge*halfWidth,r.at*leg,t);
  const reach=clamp(.65+wash*.38);
  c.save();
  c.globalAlpha=ease(77,32,z)*ease(-13,-6,z);
  // A continuous basalt shelf with fractured faces. The rock never
  // follows the tide; only the foam and the exposed waterline move.
  const length=Math.ceil(size*34);
  for(let i=0;i<length;i++){
    const x=round(start)+i*side;
    if(x<0||x>c.canvas.width)continue;
    const d=i/size,u=d+seed*3;
    const h=(.56+noise(u*.46,seed)*3.4+noise(u*1.65,7)*.83+hash(Math.floor(u*6),seed)*.24)*ease(-.4,1.45,d);
    const foot=noise(u*.63,4)*1.1+noise(u*2,9)*.26;
    const top=round(water-size*h),base=round(water+size*(foot-.21));
    const split=noise(u*1.9,3),high=hash(Math.floor(u*2.7),seed);
    dot(c,'#0b1428',x,top,1,base-top+1);
    dot(c,split>.58?'#293553':'#1d2742',x,top,1,(base-top)*(.27+.5*high));
    dot(c,high>.72?'#536380':'#37486b',x,top,1,Math.max(1,size*(.13+.48*split)));
    if(high>.36)dot(c,'#99b6ca',x,top);
    const surf=clamp(.24+wash*.2+.37*sin(t*3+u*.88)+.13*sin(t*5+d*3));
    const line=base-size*surf*.45;
    dot(c,'#135070',x,line,1,Math.max(1,size*(.21+surf*.66)));
    dot(c,'#2ea0ab',x,line,1,Math.max(1,size*(.12+surf*.48)));
    const fleck=hash(Math.floor(u*7),Math.floor(t*4));
    if(fleck+surf>.45)dot(c,'#b5ebf5',x,line,1,Math.max(1,size*surf*fleck*.38));
    if(i%3===0)dot(c,'#7ec6da',x,line+fleck*size,2);
  }
  for(let i=0;i<62;i++){
    const a=(hash(i,seed)+t*.89)%1;
    const x=start+side*size*(hash(i,2)*5-a*1.6);
    const h=(.2+reach*2.6)*hash(i,13)*size;
    dot(c,i%2?'#f2ffff':'#76bcd4',x,water+size*.22-4*h*a*(1-a),1+i%2,1+size*.12);
  }
  c.restore();
}

function crossing(c:C,w:World,W:number,H:number){
  const b=w.watch!.boat,t=w.time;
  const v=nightSea(c,W,H,b,t),{x,y,px,flash,surface,origin,scale,range}=v;
  for(let i=reefs.length-1;i>=0;i--)for(const s of [-1,1])headland(c,v,w,i,s);
  // Expanding tracks follow the actual previous stern positions through a turn.
  for(const p of b.wake){
    const age=t-p.at,z=p.z-origin;
    if(z< -12||age>2.5)continue;
    c.globalAlpha=clamp(p.power*(1-age/2.5));
    for(let i=0;i<25;i++){
      const side=i%2?1:-1;
      const u=p.x+side*(.04+age*.26)*hash(i,round(p.at*21));
      const d=z+hash(i,21)*.68;
      const fx=px(u,d),fy=surface(u,d);
      dot(c,'#54dedf77',fx-2,fy-1,4+age*3,3+age*5);
      dot(c,i%4?'#71c6d9':'#efffff',fx,fy,2+age,2+age*2);
    }
  }
  c.globalAlpha=1;
  c.globalCompositeOperation='lighter';
  for(let j=0;j<6;j++){
    const spread=range*(.32-.043*j),u=px(b.x+sin(b.yaw)*1.3,15);
    const end=v.base(17-j*1.4);
    poly(c,'#ffb9570b',[x-4,y-15],[x+4,y-15],[u+spread,end],[u-spread,end]);
    disk(c,'#fdbc4c08',u,end,spread,spread*.38);
  }
  c.globalCompositeOperation='source-over';
  const route=[{x,y}],next=(b.rescued+1)*leg-origin;
  for(let z=.5;z<=Math.min(next,42);z+=.42){
    const u=mix(b.x,courseAt(b.distance+z/leg),ease(0,7,z));
    route.push({x:px(u,z),y:v.base(z)+.28*(surface(u,z)-v.base(z))});
  }
  pathLight(c,route,t,1,true,27);
  const u=b.rescued<3?px(b.swimmer,next):0;
  const h=b.rescued<3?surface(b.swimmer,next):0;
  const person=()=>{
    if(b.rescued===3)return;
    const q=ease(0,1.08,b.rope);
    const sx=mix(u,x,q),sy=mix(h,y+7,q)-sin(q*Math.PI)*21;
    halo(c,sx,sy,scale(next)*36,'#ff673ab5');
    if(q>0)stroke(c,gold,x,y,sx,sy,2);
    c.save();c.translate(round(sx),round(sy));c.scale(scale(next),scale(next));
    survivor(c,0,0,t,b.rescued);c.restore();
  };
  if(!b.rope)person();
  rescueBoat(c,x,y,w,flash);
  if(b.rope)person();
  squall(c,W,H,t,flash);
  if(b.impact>0){
    c.globalAlpha=b.impact;dot(c,'#f6726377',0,0,W,H);
    for(let i=0;i<40;i++)dot(c,light,x+sin(i*4)*(1-b.impact)*55,y+cos(i*4)*36-18,2,4);
    c.globalAlpha=1;
  }
}

function harbour(c:C,w:World,W:number,H:number){
  const t=w.time,elapsed=w.watch!.elapsed,dawn=ease(0,8,elapsed),horizon=round(H*.36);
  const sky=c.createLinearGradient(0,0,0,horizon);
  sky.addColorStop(0,'#111639');sky.addColorStop(.58,'#4e4169');sky.addColorStop(1,'#f77c77');
  c.fillStyle=sky;c.fillRect(0,0,W,horizon);
  for(let i=0;i<W*.49;i++){
    const x=hash(i,7)*W,y=hash(i,66)*horizon*.79;
    dot(c,sin(t*2+i)>.45?'#fffbd9':'#aeadd2',x,y,i%13?1:2,1);
  }
  const moon=round(W*.72),my=horizon*(1.12-.46*dawn);
  halo(c,moon,my,47,'#ffa9835c');disk(c,light,moon,my,14);
  for(let i=0;i<28;i++){
    const u=(hash(i,32)*W+t*(1+i%3)*.65)%(W+64)-32;
    const v=horizon*(.56+.38*hash(i,41));
    dot(c,i%4?'#ec9b9866':'#fdb49f',u,v,12+hash(i,70)*45,1+i%3);
  }
  for(let j=0;j<2;j++)for(let x=0;x<W;x+=2){
    const h=(.32+.92*abs(x/W-.5))*(noise(x/51,4+j)*34+noise(x/14,9)*11)-j*6;
    if(h>0)dot(c,j?'#252448':'#643f66',x,horizon-h,2,h+1);
  }
  const sea=c.createLinearGradient(0,horizon,0,H);
  sea.addColorStop(0,'#597bab');sea.addColorStop(.32,'#1b5281');sea.addColorStop(1,'#0e203f');
  c.fillStyle=sea;c.fillRect(0,horizon,W,H-horizon);
  for(let i=0;i<W*3;i++){
    const depth=hash(i,41)**1.4,u=(hash(i,18)*W+t*(1+depth*4))%W;
    const y=horizon+depth*(H-horizon)+sin(i+t*2)*depth*2;
    dot(c,abs(u-moon)<(4+hash(i,32)*45)*(1-depth)?'#ffcd929c':i%4?'#72c6e444':'#141a494f',u,y,2+depth*17,1+depth);
  }
  for(let i=0;i<5;i++){
    const u=W*(.96-.064*elapsed)+i*13,v=horizon*(.54+.06*sin(i));
    for(const s of [-1,1])stroke(c,ink,u,v,u+4*s,v-2-sin(6*t+i)*2);
  }
  dot(c,'#ffb747'+round(dawn*63).toString(16).padStart(2,'0'),0,0,W,H);
  const lx=round(W*.18),ly=horizon+10;
  for(let j=0;j<20;j++){
    const u=lx+sin(j*3+t)*4,v=ly+8+j*2;
    dot(c,j%4?'#281d3a66':'#f9b98588',u-10+sin(j)*7,v,13+cos(j)*6,2);
  }
  disk(c,ink,lx,ly,48,8);
  for(let i=0;i<9;i++)disk(c,i%2?ink:'#342445',lx-43+10*i,ly-3,6+hash(i,8)*7,4+hash(i,6)*6);
  for(let i=0;i<42;i++){
    const r=12-Math.floor(i/9);
    dot(c,ink,lx-r-1,ly-i,2*r+3);
    dot(c,i>17&&i<29?'#cd423c':'#fbd6aa',lx-r+1,ly-i,r+4);
  }
  for(let j=0;j<3;j++){
    dot(c,ink,lx-3,ly-10-j*12,6,8);dot(c,gold,lx-2,ly-9-j*12,4,5);
  }
  dot(c,ink,lx-14,ly-44,29,4);dot(c,light,lx-14,ly-44,29,1);
  dot(c,ink,lx-11,ly-55,23,15);dot(c,gold,lx-7,ly-52,14,9);
  poly(c,ink,[lx-14,ly-55],[lx,ly-64],[lx+14,ly-55]);
  halo(c,lx,ly-48,36,'#ffcc689e');disk(c,light,lx,ly-48,4);
  const reach=lx+W*cos(t*.81);
  poly(c,'#fff9c654',[lx,ly-51],[lx,ly-45],[reach,ly+8],[reach,ly-55]);
  const x=W*mix(-.18,.59,ease(0,7,elapsed)),y=H*mix(.45,.65,ease(0,7,elapsed));
  const s=clamp(W/140,1.27,2.4);
  launch(c,x,y,t,s,elapsed);
  const flight=ease(6.7,8.65,elapsed);
  const deck=round(H*.71);
  for(let i=0;i<8;i++){
    dot(c,ink,W*.66-i,deck+i*5,W,5);dot(c,i%2?'#ad6949':'#c78350',W*.66-i+1,deck+i*5,W,4);
  }
  for(let j=W*.67;j<W;j+=37){
    dot(c,ink,j,deck+28,12,39);dot(c,brass,j+2,deck+30,5,33);disk(c,gold,j+5,deck+28,6,2);
  }
  fisherman(c,W*.84,deck+8,t,false);
  skebob(c,mix(x+s*19,W*.70,flight),mix(y-s*15+sin(t*3)*1.6,deck+12,flight)-sin(flight*Math.PI)*46,
    t,flight>0&&flight<1?'fly':elapsed<4?'speak':flight===1&&elapsed<8.95?'land':'perch',1,s*.32);
  stroke(c,ink,W*.84-10,deck-17,W*.84-23+sin(t*6)*4,deck-31,7);
  stroke(c,gold,W*.84-9,deck-16,W*.84-22+sin(t*6)*4,deck-30,4);
}
export function pilotView(c:C,w:World,W:number,H:number){
  c.save();c.setTransform(1,0,0,1,0,0);
  const m=w.watch!,home=m.stage==='home';
  if(home)harbour(c,w,W,H);else crossing(c,w,W,H);
  const flash=home?Math.max(ease(.72,0,m.elapsed),ease(9.42,10,m.elapsed)):ease(1.68,1,m.elapsed);
  if(flash>0){c.globalAlpha=flash;dot(c,'#fff0c1',0,0,W,H)}
  c.restore();
}
