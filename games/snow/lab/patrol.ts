import {routes} from './coast';
import {DEPTH,cos,sin,type XY} from './math';
import type {World} from './world';
import {Sahur,distance,type Round} from './sahur';

export const patrolKey='korda.patrol.v1';
export const gift={x:1429,y:-801},camp={x:880,y:-1730},medicine={x:875,y:-1774};
const road=routes[2].filter(([x])=>x>=880).map(([x,y])=>({x,y}));
type Stage='gift'|'road'|'fight'|'recover'|'complete'|'done';
type Save=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const guards=()=>[new Sahur(0,939,-1694,false),new Sahur(1,967,-1754,true),
  new Sahur(2,822,-1727,false),new Sahur(3,850,-1751,true)];

export class Patrol{
  stage:Stage='gift';
  target:XY=gift;
  elapsed=0;
  enemies:Sahur[]=[];
  rounds:Round[]=[];
  constructor(w:World,private save?:Save){
    let saved='';
    try{saved=save?.getItem(patrolKey)??''}catch{}
    w.objects=w.objects.filter(p=>distance(p,camp)>218||!['green','palm','stone','fir'].includes(p.kind));
    for(const [x,y,i] of [[762,-1750,15],[893,-1826,16],[1022,-1775,17]]){
      const hut=w.cargo(x,y,1,i);hut.r=42;hut.hp=hut.strength=Infinity;
    }
    for(const [x,y,i] of [[857,-1696,0],[882,-1697,1],[979,-1666,0],[802,-1810,1],[943,-1782,0]])w.cargo(x,y,1.22,i);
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
    w.paw=false;w.equip=true;w.gun='glock';w.ammo.glock=w.capacity;w.ammo.old=1;w.reload=undefined;w.hp=3;
  }
  private enter(s:Stage){
    this.stage=s;this.elapsed=0;this.target=this.mapPoint;
    try{this.save?.setItem(patrolKey,s==='complete'?'done':s)}catch{}
  }
  restart(w:World){
    const near=this.stage==='fight'||this.stage==='recover';
    Object.assign(w.buggy!,{driving:false,x:near?1062:1310,y:near?-1516:-800,yaw:-2.1,speed:0,vx:0,vy:0,turn:0,steer:0,throttle:0});
    w.x=near?1028:1405;w.y=near?-1556:-800;
    w.vx=w.vy=w.immersion=w.water=0;w.swimming=false;
    w.shots=[];this.rounds=[];w.bursts.clouds=[];w.bursts.cancel();
    if(this.stage==='fight'){this.enemies=guards();this.elapsed=0}
    if(this.issued&&this.active)this.equip(w);
  }
  prompt(w:World){
    if(w.room||w.swimming||w.revive||w.buggy?.driving)return '';
    if(this.stage==='gift'&&distance(gift,w)<46)return 'Взять Glock';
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
      if(distance(w,camp)<279){
        this.enter('fight');this.enemies=guards();w.emit('cracky',camp.x,camp.y,.87,.61);
      }else if(w.ticks%12===0){
        let best=Infinity,index=0;
        road.forEach((p,i)=>{const d=distance(w,p);if(d<best){best=d;index=i}});
        this.target=road[Math.min(index+(best>121?0:3),road.length-1)];
      }
    }
    for(const e of this.enemies)e.step(w,dt,this.elapsed>e.id*.85,this.rounds);
    if(this.stage!=='fight')return;
    const living=this.enemies.filter(e=>e.hp);
    if(!living.length){this.rounds=[];this.enter('recover');return}
    this.target=living.reduce((a,b)=>distance(w,a)<distance(w,b)?a:b);
    for(let i=this.rounds.length-1;i>=0;i--){
      const r=this.rounds[i];r.life-=dt;
      r.x+=r.dx*247*dt;r.y+=r.dy*DEPTH*247*dt;
      const ground={x:r.x,y:r.y+15};
      // The top of a crate is higher than the player's firing plane.
      const cover=w.nearby(ground.x,ground.y,60).find(p=>p.r&&p.kind!=='stump'&&(
        distance(ground,p)<p.r+1||p.kind==='gear'&&distance({x:r.x,y:r.y+26},p)<p.r+1));
      if(cover){w.damage(cover,1,r.dx);w.burst(r.x,r.y+15,15,'chip',6,49)}
      else if(!w.roll&&w.z<11&&distance(w,ground)<14)w.hurt(r.dx,r.dy);
      else if(r.life>0)continue;
      this.rounds.splice(i,1);
    }
  }
  caption(w:World){
    if(this.stage==='gift')return ['02   СТУК В ЧАЩЕ','Ада оставила на пирсе Glock и полный магазин.'];
    if(this.stage==='complete'||this.stage==='done')return ['02   МИССИЯ ВЫПОЛНЕНА','Ада благодарит тебя за спасённые лекарства.'];
    if(this.stage==='recover')return ['ЛАГЕРЬ САХУРОВ','Забери ящик с красным крестом у хижины.'];
    if(!w.ammo.old&&w.gun==='old'&&!w.paw&&!w.buggy?.driving)
      return ['ОДНОЗАРЯДНЫЙ',w.reload?'Вставляем патрон…':'Нажми огонь ещё раз или R для перезарядки.'];
    if(this.stage==='road'){
      if(this.elapsed<6)return ['АДА  •  ПО РАЦИИ','Сахуры утащили ящик лекарств! Их следы ведут в лес.'];
      return ['К ЛЕСНОМУ ЛАГЕРЮ   '+Math.ceil(distance(w,camp)/5)+' м',w.buggy?.driving?'На развилке поверни на север.':'Садись в багги и следуй за стрелкой.'];
    }
    return ['САХУРЫ   '+this.enemies.filter(e=>!e.hp).length+' / 4',w.buggy?.driving?'Выйди из багги или тарань охрану.':'Уходи с линии огня. Ящики прикроют от пуль.'];
  }
}
