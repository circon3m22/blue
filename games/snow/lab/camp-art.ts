import {dot,disk,stroke,poly,type C} from '../island/pixels';
import {rng,round,abs,sin,DEPTH} from './math';
import {gift,bottle,medicine,type Patrol} from './patrol';
import {pattern} from './sahur';
import {pose} from './sahur-art';
import type {World} from './world';

const ink='#2b1d30',wood='#754032',honey='#eca855',cream='#ffe69e';
export function drawHut(c:C,i:number){
  const random=rng(332+i),paint=['#bd392d','#127376','#354877'][i];
  const roof=['#ce7639','#b35231','#c5833c'][i],peak=-111-i*5;
  disk(c,'#311c3360',6,1,62,11);
  dot(c,ink,-53,-64,106,58);
  for(let n=-49;n<50;n+=5){
    dot(c,wood,n,-58,4,50);dot(c,n<0?'#ab6035':'#98512b',n,-50,3,41);
    dot(c,'#e69848',n,-44+random()*11,1,14+random()*12);
    dot(c,'#522938',n,-28+random()*8,3,2);
  }
  for(const x of [-51,-18,14,46]){
    dot(c,ink,x-2,-63,10,66);dot(c,'#894533',x,-60,6,61);
    dot(c,'#cd7742',x,-59,2,58);
    for(const y of [-44,-41,-14,-11])dot(c,honey,x-1,y,8,2);
  }
  dot(c,ink,-12,-48,26,43);
  for(let n=0;n<3;n++){
    dot(c,ink,-17-n*3,-8+n*5,35+n*6,6);
    dot(c,'#b3633c',-16-n*3,-8+n*5,33+n*6,3);
    dot(c,honey,-16-n*3,-8+n*5,32+n*6);
  }
  for(const x of [-34,33]){
    dot(c,ink,x-10,-44,21,21);dot(c,paint,x-9,-42,19,17);
    dot(c,ink,x-6,-40,13,11);
    for(let n=-5;n<=5;n+=5)dot(c,honey,x+n,-40,1,12);
    dot(c,honey,x-11,-25,23,2);
  }
  // Overlapping thatch bundles flare past the wall, their tips breaking
  // up the silhouette. Three colour bands follow the pitch of the roof.
  poly(c,ink,[-72,-50],[-11,peak],[11,peak],[72,-50],[64,-43],[-63,-43]);
  for(let row=0;row<5;row++){
    const width=67-row*12,y=-50+(peak+50)*row/5;
    for(let x=-width;x<=width;x+=3){
      const u=x*.8,v=y-13+random()*3,end=y+random()*6-abs(x)*.04;
      stroke(c,'#60302e',u,v,x,end,4);
      stroke(c,random()<.45?roof:'#a95132',u,v,x,end-2,3);
      stroke(c,x>width*.5?'#b86435':random()<.6?honey:'#e28a39',u,v,x-1,end-3);
      if(random()<.36)dot(c,cream,x,end-6,1,3);
    }
  }
  for(const s of [-1,1]){
    stroke(c,ink,-s*12,peak-10,s*13,peak+5,4);
    stroke(c,honey,-s*12,peak-10,s*13,peak+5,2);
    for(let n=0;n<4;n++){
      const x=s*(9+14*n),y=-42-n;
      poly(c,n%2?paint:cream,[x-5,y],[x+5,y],[x,y+8]);
    }
  }
  // Painted wooden masks over the doorways.
  disk(c,ink,0,-59,12,16);disk(c,wood,0,-60,10,14);
  disk(c,paint,0,-61,8,11);
  for(const s of [-1,1]){
    dot(c,cream,s*5-3,-65,6,6);dot(c,ink,s*5-1,-64,3,4);
    stroke(c,honey,0,-69,s*8,-73,2);
  }
  dot(c,honey,-1,-64,3,10);dot(c,ink,-5,-54,11,4);dot(c,cream,-4,-54,9,2);
}
export function campArt(c:C,f:C,w:World,m:Patrol){
  const t=w.time;
  if(m.stage==='gift'||m.stage==='fight'||m.stage==='recover'){
    const gun=m.stage==='gift',{x,y}=gun?gift:medicine;
    disk(c,'#2816296e',x+2,y,18,4);
    dot(c,ink,x-15,y-20,31,20);dot(c,gun?'#75422e':'#c6af7c',x-13,y-17,27,15);
    dot(c,cream,x-13,y-19,27,5);dot(c,ink,x-13,y-14,27,2);
    for(const s of [-11,9])dot(c,wood,x+s,y-19,3,17);
    if(gun){
      dot(c,ink,x-6,y-12,5,8);dot(c,honey,x-6,y-12,4,7);
      dot(c,ink,x-8,y-15,18,5);dot(c,'#efefcd',x-7,y-14,16,2);
    }else{
      dot(c,'#fff6d0',x-8,y-16,17,14);
      dot(c,'#df363b',x-6,y-11,13,4);dot(c,'#df363b',x-2,y-15,5,12);
    }
    if(m.stage!=='fight'){
      const v=round(y-32+sin(t*4)*2);
      poly(f,ink,[x-8,v],[x+9,v],[x,v+9]);poly(f,'#ffcb55',[x-6,v+1],[x+6,v+1],[x,v+7]);
    }
  }
  if(m.stage==='bottle'){
    const {x,y}=bottle;
    disk(c,'#301d3877',x,y,10,3);dot(c,ink,x-5,y-14,11,15);dot(c,ink,x-2,y-19,5,6);
    dot(c,'#375c41',x-4,y-13,9,12);dot(c,'#fd953c',x-4,y-10,9,5);
    dot(c,'#efffa5',x-3,y-13,2,6);dot(c,'#fed89b',x-1,y-20,6,3);
    const top=y-32+sin(t*4)*2;
    poly(f,ink,[x-8,top],[x+8,top],[x,top+9]);poly(f,'#ffd56d',[x-6,top+1],[x+6,top+1],[x,top+7]);
  }
  if(m.stage==='ignite'&&!w.bursts.flights.length){
    for(const h of m.huts){
      const v=h.y-60+sin(t*5)*3;
      disk(f,ink,h.x,v,7);disk(f,'#ff882d',h.x,v,5);disk(f,cream,h.x,v,2);
    }
  }
  for(const e of m.enemies){
    if(!e.hp)continue;
    if(e.state==='aim'){
      const {muzzle}=pose(e);
      const a=Math.atan2((e.aim.y-muzzle.y)/DEPTH,e.aim.x-muzzle.x);
      for(const offset of [pattern[0],0,pattern[pattern.length-1]]){
        for(let d=8;d<163;d+=offset?11:7){
          dot(f,e.left<.4?'#ff492f':'#ffb644cc',muzzle.x+Math.cos(a+offset)*d,muzzle.y+Math.sin(a+offset)*DEPTH*d,offset?1:2,2);
        }
      }
    }
    if(e.state==='windup'||e.state==='aim'){
      dot(f,ink,e.x-3,e.y-62,6,14);dot(f,'#ffe079',e.x-1,e.y-60,2,6);dot(f,cream,e.x-1,e.y-52,2,2);
    }
  }
  for(const r of m.rounds){
    stroke(f,'#de4e28',r.x-9*r.dx,r.y-9*r.dy*DEPTH,r.x,r.y,3);
    stroke(f,cream,r.x-7*r.dx,r.y-7*r.dy*DEPTH,r.x,r.y,2);
  }
}
