import {disk,dot,halo,stroke,poly,type C} from '../island/pixels';
import {abs,clamp,cos,ease,hash,mix,noise,round,sin} from './math';
import {keeper,channel,relay,type Watch} from './watch';
import type {World} from './world';

const ink='#201d37',brass='#cf7639',gold='#ffc35a',light='#fff9cd',red='#ee4943';
function marker(f:C,x:number,y:number,t:number){
  y+=sin(t*4)*2;
  poly(f,ink,[x-9,y],[x+10,y],[x,y+11]);poly(f,gold,[x-6,y+2],[x+7,y+2],[x,y+9]);
}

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
    fisherman(w.y<keeper.y?f:c,keeper.x,keeper.y,t,m.initial);
    if(m.initial){
      const sx=x-18;
      halo(c,sx,y-12,31,'#ff43239a');
      dot(c,ink,sx-3,y-17,7,17);dot(c,red,sx-2,y-17,4,14);disk(c,light,sx,y-17,3,4);
      for(let i=0;i<42;i++){
        const a=(i/42+t*.33)%1,px=sx+a*42+10*sin(7*a+t)*a,py=y-19-a*125;
        c.globalAlpha=(1-a)*.64;
        disk(c,i%3?'#ed394a':'#ff964b',px+hash(i,8)*14,py,3+a*16,3+a*12);
      }
      c.globalAlpha=1;
      marker(f,keeper.x,keeper.y-70,t);
    }
    if(m.initial||m.stage==='pass'){
      for(const i of [3,5,7,9,11]){
        const {x:px,y:py}=channel[i];
        const dy=py+sin(i+t*2)*2;
        disk(c,'#20466480',px,py,9,3);disk(c,'#ab3533',px,dy-4,4,6);
        dot(c,light,px-4,dy-6,9,2);dot(c,'#fffcef',px-10,py+1,6,1);
        if(sin(t*4+(m.initial?-i:i))>0){halo(c,px,dy-9,15,'#ffb937aa');disk(c,gold,px,dy-9,2)}
      }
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
    if(['pass','fight','cell'].includes(m.stage)){
      disk(c,'#271a3866',x,y,17,5);dot(c,ink,x-13,y-17,26,18);
      dot(c,brass,x-11,y-14,22,13);dot(c,gold,x-11,y-14,19,11);
      for(const s of [-8,5])dot(c,ink,x+s,y-19,4,4);
      dot(c,ink,x-5,y-12,10,8);dot(c,'#69ffe7',x-3,y-11,6,6);
      if(m.stage==='cell')marker(f,x,y-37,t);
    }
  }
}

function launch(c:C,x:number,y:number,t:number,size:number,heading:number){
  c.save();c.translate(round(x),round(y+sin(t*3)*1.6));c.scale(size*(heading>0?1:-1),size);
  disk(c,'#10173596',0,1,29,5);
  for(let i=0;i<30;i++){
    const u=(hash(i,18)+t*.65)%1;
    dot(c,i%2?'#aaf4ff':'#54c7dc',-16-45*u,(i%2?1:-1)*u*hash(i,9)*9,3+i%6,1);
  }
  poly(c,ink,[-25,-10],[31,-13],[22,0],[-21,0]);
  poly(c,'#cf4439',[-23,-8],[27,-10],[20,-2],[-20,-2]);
  stroke(c,light,-24,-10,30,-13,2);
  dot(c,ink,-13,-23,27,12);dot(c,'#ebbf85',-11,-21,23,9);
  for(let j=0;j<3;j++){dot(c,ink,-10+8*j,-20,6,6);dot(c,'#ffac34',-9+8*j,-20,4,5)}
  dot(c,ink,-16,-25,33,4);dot(c,light,-15,-25,31,2);
  dot(c,'#211d36',-4,-36,2,13);stroke(c,ink,-21,-11,-3,-35);
  dot(c,red,-13,-35,10,5);dot(c,light,-13,-35,10,2);
  halo(c,18,-15,14,'#ffcb669a');disk(c,light,18,-15,2);
  c.restore();
}

// Through the lighthouse glass. The buoys and steering input share the
// same horizontal projection, independent of orientation or pixel density.
export function pilotView(c:C,w:World,W:number,H:number){
  const m=w.watch!,t=w.time,home=m.stage==='home',dawn=home?ease(0,7,m.elapsed):0;
  const horizon=round(H*.338),mid=round(W/2),range=W*.36;
  c.save();c.setTransform(1,0,0,1,0,0);
  const sky=c.createLinearGradient(0,0,0,horizon);
  sky.addColorStop(0,'#101335');sky.addColorStop(.58,'#443562');sky.addColorStop(1,'#fa836d');
  c.fillStyle=sky;c.fillRect(0,0,W,horizon);
  for(let i=0;i<W*.49;i++){
    const x=hash(i,7)*W,y=hash(i,66)*horizon*.79;
    dot(c,sin(t*2+i)>.45?'#fffbd9':'#aeadd2',x,y,i%13?1:2,1);
  }
  const moon=round(W*.72),my=horizon*.64;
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
  const at=(i:number)=>({x:mid+range*(m.buoy(i)),y:H*(.443+i*.119)});
  for(let i=0;i<3;i++){
    const p=at(i);
    for(let j=0;j<12;j++){
      const x=hash(j,i+6)*W;
      if(abs(x-p.x)<W*.115)continue;
      const y=p.y+9*hash(j,i+3),r=6+hash(j,i)*11+i*3;
      disk(c,'#51cbdb',x,y,r+3+sin(t*3+j)*2,4);
      poly(c,ink,[x-r,y],[x-r*.46,y-r*.69],[x+r*.23,y-r*.84],[x+r,y]);
      poly(c,'#726182',[x-r,y],[x-r*.46,y-r*.69],[x+r*.23,y-r*.84],[x-r*.21,y-r*.42]);
      dot(c,'#b4eff1',x-r*.77,y+2,r*1.35,1);
    }
  }
  const active=at(Math.min(2,m.channel)),bx=mid+(home?mix(m.beam,1,dawn):m.beam)*range,by=active.y;
  c.globalCompositeOperation='lighter';
  for(let j=0;j<4;j++){
    const half=range*(.16-j*.029);
    poly(c,'#ffbd591b',[mid-7,H],[bx-half,by-4],[bx+half,by-4],[mid+7,H]);
    disk(c,'#ffbd591c',bx,by-4,half,half*.45);
  }
  c.globalCompositeOperation='source-over';
  const n=Math.min(2,m.channel),last=n?at(n-1):{x:mid,y:horizon+5};
  const u=home?1:ease(0,1,m.progress),sx=mix(last.x,active.x,u)+dawn*W*.91,sy=mix(last.y,by,u)+dawn*H*.12;
  launch(c,sx,sy,t,(.42+(n+u)*.145)*clamp(W/315,.76,1.26),home?1:active.x-last.x);
  for(let i=0;i<3;i++){
    const p=at(i),x=p.x,y=p.y+sin(t*3+i);
    const color=i<m.channel?'#5effcd':n===i?gold:'#aebcdc';
    disk(c,ink,x,y,6,2);dot(c,red,x-3,y-7,7,7);dot(c,light,x-3,y-5,7,2);
    dot(c,ink,x-1,y-14,3,8);disk(c,color,x,y-14,3);
    if(i<=m.channel)halo(c,x,y-14,14+4*sin(t*4),color+'88');
    if(i===m.channel){
      marker(c,x,y-35,t);
      dot(c,ink,x-18,y+6,36,6);dot(c,m.aligned?'#6cffe2':gold,x-17,y+7,34*m.progress,4);
    }
  }
  dot(c,'#ffb747'+Math.round(dawn*63).toString(16).padStart(2,'0'),0,0,W,H);
  // Brass rail, enamel ribs and the Fresnel lens in the foreground.
  for(const x of [0,W-6]){
    dot(c,ink,x,0,7,H);dot(c,'#66536a',x+2,0,2,H);
    for(let y=10;y<H;y+=38)dot(c,brass,x+1,y,4,2);
  }
  for(let i=0;i<4;i++){
    const y=H-24+i*7;
    dot(c,ink,0,y,W,7);dot(c,i?'#43334a':brass,0,y,W,2);
  }
  halo(c,mid,H-4,53,'#ffbd51b8');
  disk(c,ink,mid,H,34,32);disk(c,brass,mid,H,31,29);disk(c,gold,mid,H,26,26);disk(c,light,mid,H,21,21);
  for(let i=0;i<5;i++)dot(c,'#f7984c',mid-29,H-4-i*5,59,1);
  const flash=home?ease(7.43,8,m.elapsed):ease(.71,0,m.elapsed);
  if(flash>0){c.globalAlpha=flash;dot(c,'#fff0c1',0,0,W,H)}
  c.restore();
}
