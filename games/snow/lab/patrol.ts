import {routes} from './coast';
import {DEPTH,cos,sin,type XY} from './math';
import type {World} from './world';
import {Sahur,distance,type Round} from './sahur';

export const patrolKey='korda.patrol.v1';
export const gift={x:1429,y:-801},camp={x:600,y:-1260},medicine={x:592,y:-1320};
const approach=[{x:1086,y:-1220},{x:979,y:-1230},{x:886,y:-1260},camp];
const road=[...routes[2].filter(([,y])=>y>-1220).map(([x,y])=>({x,y})),...approach];
function clearing(p:XY){
  if(distance(p,camp)<223)return true;
  return approach.slice(1).some((b,i)=>{
    const a=approach[i],t=Math.max(0,Math.min(1,(p.x-a.x)/(b.x-a.x)));
    return distance(p,{x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)})<70;
  });
}
type Stage='gift'|'road'|'fight'|'recover'|'complete'|'done';
type Save=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const groups=[
  [[747,-1250],[677,-1288]],
  [[665,-1178],[530,-1280],[525,-1234]],
  [[536,-1310],[655,-1327],[532,-1252]]
];
const guards=(wave:number)=>groups[wave].map(([x,y],id)=>new Sahur(id,x,y,id===1||wave===2&&id===2));
const waves=['ДОЗОР','У ХИЖИН','ОХРАНА ГРУЗА'];

export class Patrol{
  stage:Stage='gift';
  target:XY=gift;
  elapsed=0;wave=0;breakTime=0;
  enemies:Sahur[]=[];
  rounds:Round[]=[];
  constructor(w:World,private save?:Save){
    let saved='';
    try{saved=save?.getItem(patrolKey)??''}catch{}
    if(saved==='fight1'||saved==='fight2'){this.wave=Number(saved.slice(-1));saved='fight'}
    if(saved!=='done'){
      w.paw=true;w.equip=false;w.gun='old';w.reload=undefined;
      w.bursts.cancel();w.bursts.flights=[];w.bursts.clouds=[];
    }
    w.objects=w.objects.filter(p=>!clearing(p)||!['green','palm','stone','fir'].includes(p.kind));
    for(const [x,y,i] of [[450,-1298,15],[590,-1370,16],[730,-1341,17],[453,-1185,16]]){
      const hut=w.cargo(x,y,1,i);hut.r=42;hut.hp=hut.strength=Infinity;
    }
    for(const [x,y,i] of [[577,-1223,0],[602,-1223,1],[700,-1211,0],[550,-1335,1],[638,-1292,0],[526,-1208,1]])w.cargo(x,y,1.22,i);
    if(saved==='road'||saved==='fight'||saved==='recover'||saved==='done'){
      this.stage=saved;this.equip(w);
      if(saved==='fight'||saved==='recover')this.restart(w);
      if(saved==='done')w.equip=false;
    }
    this.target=this.mapPoint;
  }
  get active(){return this.stage!=='done'&&this.stage!=='complete'}
  get issued(){return this.stage!=='gift'}
  get mapPoint(){return this.stage==='gift'?gift:this.stage==='recover'?medicine:camp}
  private equip(w:World){
    w.paw=false;w.equip=true;w.gun='old';w.ammo.old=1;w.reload=undefined;w.hp=3;
  }
  private enter(s:Stage){
    this.stage=s;this.elapsed=0;this.target=this.mapPoint;
    try{this.save?.setItem(patrolKey,s==='complete'?'done':s)}catch{}
  }
  restart(w:World){
    const near=this.stage==='fight'||this.stage==='recover';
    Object.assign(w.buggy!,{driving:false,x:near?870:1310,y:near?-1260:-800,yaw:-2.1,speed:0,vx:0,vy:0,turn:0,steer:0,throttle:0});
    w.x=near?804:1405;w.y=near?-1260:-800;
    w.vx=w.vy=w.immersion=w.water=0;w.swimming=false;
    w.shots=[];this.rounds=[];w.bursts.clouds=[];w.bursts.cancel();
    if(this.stage==='fight'){this.enemies=guards(this.wave);this.elapsed=this.breakTime=0}
    if(this.issued&&this.active)this.equip(w);
  }
  prompt(w:World){
    if(w.room||w.swimming||w.revive||w.buggy?.driving)return '';
    if(this.stage==='gift'&&distance(gift,w)<46)return 'Взять пистолет';
    if(this.stage==='recover'&&distance(medicine,w)<43)return 'Забрать лекарства';
    return '';
  }
  use(w:World){
    if(!this.prompt(w))return false;
    if(this.stage==='gift'){
      this.equip(w);this.enter('road');w.emit('action4',w.x,w.y,.72,.83);
    }else{
      this.enemies=[];this.enter('complete');w.burst(medicine.x,medicine.y,15,'star',23,72);
      w.emit('signal',w.x,w.y,.8,1.4);
    }
    return true;
  }
  // Touch shots follow the facing direction, correcting the offset between
  // the paw and the centre of a target inside a narrow forward cone.
  assist(w:World,tip:XY){
    let best=185,angle=w.angle;
    for(const e of this.enemies){
      const d=distance(w,e),dx=e.x-w.x,dy=(e.y-w.y)/DEPTH;
      if(!e.hp||d>=best||dx*cos(w.angle)+dy*sin(w.angle)<.957*d)continue;
      best=d;angle=Math.atan2((e.y-17-tip.y)/DEPTH,e.x-tip.x);
    }
    return angle;
  }
  step(w:World,dt:number){
    if(w.revive||this.stage==='done')return;
    this.elapsed+=dt;
    if(this.stage==='complete'){if(this.elapsed>7)this.stage='done';return}
    if(this.stage==='gift')return;
    if(this.stage==='road'){
      if(distance(w,camp)<229){
        this.enter('fight');this.enemies=guards(0);w.emit('cracky',camp.x,camp.y,.87,.61);
      }else if(w.ticks%12===0){
        let best=Infinity,index=0;
        road.forEach((p,i)=>{const d=distance(w,p);if(d<best){best=d;index=i}});
        this.target=road[Math.min(index+(best>121?0:3),road.length-1)];
      }
    }
    if(this.breakTime>0){
      for(const e of this.enemies)e.step(w,dt,false,this.rounds);
      this.breakTime-=dt;
      if(this.breakTime>0)return;
      this.enemies=guards(this.wave);this.elapsed=0;
      w.emit('cracky',camp.x,camp.y,.87,.61);
    }
    for(const e of this.enemies)e.step(w,dt,this.elapsed>e.id*1.35,this.rounds);
    if(this.stage!=='fight')return;
    const living=this.enemies.filter(e=>e.hp);
    if(!living.length){
      this.rounds=[];
      if(this.wave===groups.length-1)this.enter('recover');
      else{
        this.wave++;this.breakTime=2.6;this.target=camp;
        try{this.save?.setItem(patrolKey,'fight'+this.wave)}catch{}
        w.hp=Math.min(3,w.hp+1);
        w.emit('signal',camp.x,camp.y,.42,.71);
      }
      return;
    }
    this.target=living.reduce((a,b)=>distance(w,a)<distance(w,b)?a:b);
    for(let i=this.rounds.length-1;i>=0;i--){
      const r=this.rounds[i];r.life-=dt;
      r.x+=r.dx*247*dt;r.y+=r.dy*DEPTH*247*dt;
      const ground={x:r.x,y:r.y+15};
      // The top of a crate is higher than the player's firing plane.
      const cover=w.nearby(ground.x,ground.y,60).find(p=>p.r&&p.kind!=='stump'&&(
        distance(ground,p)<p.r+1||p.kind==='gear'&&distance({x:r.x,y:r.y+26},p)<p.r+1));
      if(cover){
        if(!r.impacts.has(cover)){r.impacts.add(cover);w.damage(cover,1,r.dx)}
        w.burst(r.x,r.y+15,15,'chip',3,49);
      }
      else if(!w.roll&&w.z<11&&distance(w,ground)<14)w.hurt(r.dx,r.dy);
      else if(r.life>0)continue;
      this.rounds.splice(i,1);
    }
  }
  caption(w:World){
    if(this.stage==='gift')return ['02   СТУК В ЧАЩЕ','Ада оставила на пирсе старый однозарядный пистолет.'];
    if(this.stage==='complete'||this.stage==='done')return ['02   МИССИЯ ВЫПОЛНЕНА','Ада благодарит тебя за спасённые лекарства.'];
    if(this.stage==='recover')return ['ЛАГЕРЬ САХУРОВ','Забери ящик с красным крестом у хижины.'];
    if(this.breakTime>0)return ['ПЕРЕДЫШКА','Слышишь стук? Перезаряди пистолет!'];
    if(!w.ammo.old&&w.gun==='old'&&!w.paw&&!w.buggy?.driving)
      return ['ОДНОЗАРЯДНЫЙ',w.reload?'Вставляем патрон…':'Нажми огонь ещё раз или R для перезарядки.'];
    if(this.stage==='road'){
      if(this.elapsed<6)return ['АДА  •  ПО РАЦИИ','Сахуры утащили ящик лекарств! Их следы ведут в лес.'];
      return ['К ЛЕСНОМУ ЛАГЕРЮ   '+Math.ceil(distance(w,camp)/5)+' м',w.y< -1090?'У поворота сверни в просеку на запад.':w.buggy?.driving?'На развилке поверни на север.':'Садись в багги и следуй за стрелкой.'];
    }
    return [waves[this.wave]+'   '+(8-groups.slice(this.wave+1).flat().length-this.enemies.filter(e=>e.hp).length)+' / 8',
      w.buggy?.driving?'Выйди из багги или тарань охрану.':this.enemies.some(e=>e.state==='aim')?'Дробовик! Кувырком в сторону!':'Держись за ящиками. Стреляй после их залпа.'];
  }
}
