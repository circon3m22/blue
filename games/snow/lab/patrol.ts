import {Watch} from './watch';
import {routes} from './coast';
import {DEPTH,cos,sin,type XY} from './math';
import type {World,Prop} from './world';
import {Sahur,distance,type Round} from './sahur';

export const patrolKey='korda.patrol.v1';
export const gift={x:1429,y:-801},camp={x:375,y:-1400};
const at=(dx:number,dy:number)=>({x:camp.x+dx,y:camp.y+dy});
export const medicine=at(-8,-60),bottle=at(39,5);
const approach=[{x:1086,y:-1220},{x:985,y:-1230},{x:830,y:-1310},{x:710,y:-1388},at(240,0),camp];
// Keep the navigation arrow a few car lengths ahead even through bends.
const footpath=approach.slice(1).flatMap((b,i)=>{
  const a=approach[i],n=Math.ceil(distance(a,b)/28);
  return Array.from({length:n},(_,j)=>({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n}));
});
export const forestRoute=[...routes[2].filter(([,y])=>y>-1220).map(([x,y])=>({x,y})),...footpath,camp];
function clearing(p:XY){
  if(distance(p,camp)<223)return true;
  return approach.slice(1).some((b,i)=>{
    const a=approach[i],t=Math.max(0,Math.min(1,(p.x-a.x)/(b.x-a.x)));
    return distance(p,{x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)})<70;
  });
}
type Stage='gift'|'road'|'fight'|'recover'|'bottle'|'ignite'|'burn'|'complete'|'done';
type Save=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const homes=[[-150,-38,15],[-10,-110,16],[130,-81,17],[-147,75,16]];
function guards(){
  const squad=[[147,10],[77,-28],[65,82],[-70,-20],...homes];
  return squad.map(([x,y],id)=>new Sahur(id,camp.x+x,camp.y+y,id===1||id===4||id===6,id>=4));
}

export class Patrol{
  stage:Stage='gift';
  target:XY=gift;
  elapsed=0;offerMap=false;
  huts:Prop[]=[];
  fireAge:number[]=[];
  private alarm=false;
  private defeated=0;
  get canThrow(){return this.stage==='ignite'}
  enemies:Sahur[]=[];
  rounds:Round[]=[];
  constructor(w:World,private save?:Save){
    let saved='';
    try{saved=save?.getItem(patrolKey)??''}catch{}
    if(saved==='fight1'||saved==='fight2')saved='fight';
    let source=1;
    if(/^burn:[0-3]$/.test(saved)){source=Number(saved.slice(5));saved='burn'}
    if(saved.startsWith('fight:')){this.defeated=Number(saved.slice(6))&255;saved='fight'}
    if(saved!=='done'){
      w.paw=true;w.equip=false;w.gun='old';w.reload=undefined;
      w.bursts.cancel();w.bursts.flights=[];w.bursts.clouds=[];
    }
    w.objects=w.objects.filter(p=>!clearing(p)||!['green','palm','stone','fir'].includes(p.kind));
    for(const [x,y,i] of homes){
      const hut=w.cargo(camp.x+x,camp.y+y,1,i);hut.r=42;hut.hp=hut.strength=Infinity;
      this.huts.push(hut);
    }
    for(const [x,y,i] of [[-23,37,0],[2,37,1],[100,49,0],[-50,-75,1],[38,-32,0],[-74,52,1]])w.cargo(camp.x+x,camp.y+y,1.22,i);
    if(saved==='road'||saved==='fight'||saved==='recover'||saved==='bottle'||saved==='ignite'||saved==='burn'||saved==='done'){
      this.stage=saved;this.equip(w);
      if(saved!=='road'&&saved!=='done')this.restart(w);
      if(saved==='done'){
        w.equip=false;this.fireAge=this.huts.map(()=>60);
        for(const hut of this.huts)hut.r=0;
      }
      if(saved==='burn')this.startFire(source);
    }
    if(this.stage==='gift'||this.stage==='road')this.enemies=guards();
    this.target=this.mapPoint;
    if(saved==='done')w.watch=new Watch(w,this,this.save,true);
  }
  get active(){return this.stage!=='done'&&this.stage!=='complete'}
  get issued(){return this.stage!=='gift'}
  get mapPoint(){return this.stage==='gift'?gift:this.stage==='recover'?medicine:this.stage==='bottle'?bottle:this.stage==='ignite'?this.huts[1]:camp}
  private startFire(index:number){
    const source=this.huts[index];
    this.fireAge=this.huts.map(h=>-distance(h,source)/53);
    this.enter('burn','burn:'+index);
  }
  impact(w:World,point:XY){
    if(!this.canThrow)return;
    const index=this.huts.findIndex(h=>Math.abs(h.x-point.x)<67&&point.y>=h.y-116&&point.y<=h.y+25);
    if(index<0){this.enter('bottle');return}
    this.startFire(index);
    w.emit('boom',point.x,point.y,.52,.7);
  }
  private burn(w:World,dt:number){
    this.huts.forEach((h,i)=>{
      const t=this.fireAge[i]+=dt;
      if(t<0||t>16)return;
      if(t<dt||Math.floor(t*1.6)!==Math.floor((t-dt)*1.6))w.emit('cracky',h.x,h.y,.52,.65+w.random()*.54);
      if(t>=6.5&&t-dt<6.5){
        h.r=0;w.emit('thump',h.x,h.y,.6,.54);
        w.burst(h.x,h.y,38,'chip',29,84);
        if(distance(w,h)<200)w.shakeCam=1.6;
      }
      if(t>1&&t<9&&!w.roll&&distance(w,h)<57)w.hurt((w.x-h.x)/57,(w.y-h.y)/57);
    });
    if(this.fireAge.every(t=>t>=14))this.enter('complete');
  }
  private equip(w:World){
    w.paw=false;w.equip=true;w.gun='old';w.ammo.old=1;w.reload=undefined;w.hp=3;
  }
  private enter(s:Stage,checkpoint:string=s==='complete'?'done':s){
    this.stage=s;this.elapsed=0;this.target=this.mapPoint;
    try{this.save?.setItem(patrolKey,checkpoint)}catch{}
  }
  restart(w:World){
    const near=['fight','recover','bottle','ignite','burn'].includes(this.stage);
    Object.assign(w.buggy!,{driving:false,x:near?camp.x+270:1310,y:near?camp.y:-800,yaw:-2.1,speed:0,vx:0,vy:0,turn:0,steer:0,throttle:0});
    w.x=near?camp.x+204:1405;w.y=near?camp.y:-800;
    w.vx=w.vy=w.immersion=w.water=0;w.swimming=false;
    w.shots=[];this.rounds=[];w.bursts.flights=[];w.bursts.clouds=[];w.bursts.cancel();
    if(near&&this.stage!=='fight'){w.x=camp.x+65;w.y=camp.y+8}
    if(this.stage==='fight'){
      this.enemies=guards().filter(e=>!(this.defeated&(1<<e.id)));this.elapsed=0;this.alarm=false;
    }
    if(this.canThrow)w.bursts.payload='fire';
    if(this.issued&&this.active)this.equip(w);
  }
  prompt(w:World){
    if(w.room||w.swimming||w.revive||w.buggy?.driving)return '';
    if(this.stage==='gift'&&distance(gift,w)<46)return 'Взять пистолет';
    if(this.stage==='recover'&&distance(medicine,w)<43)return 'Взять аптечку';
    if(this.stage==='bottle'&&distance(bottle,w)<40)return 'Взять коктейль Молотова';
    return '';
  }
  use(w:World){
    if(!this.prompt(w))return false;
    if(this.stage==='gift'){
      this.equip(w);this.enter('road');this.offerMap=true;w.emit('action4',w.x,w.y,.72,.83);
    }else if(this.stage==='recover'){
      this.enemies=[];this.enter('bottle');w.hp=3;w.burst(medicine.x,medicine.y,15,'star',23,72);
      w.emit('signal',w.x,w.y,.8,1.4);
    }else{
      this.enter('ignite');w.bursts.payload='fire';w.emit('tool',w.x,w.y,.64);
    }
    return true;
  }
  // Touch shots follow the facing direction, correcting the offset between
  // the paw and the centre of a target inside a narrow forward cone.
  assist(w:World,tip:XY){
    let best=185,angle=w.angle;
    for(const e of this.enemies){
      const d=distance(w,e),dx=e.x-w.x,dy=(e.y-w.y)/DEPTH;
      if(!e.hp||e.inside||d>=best||dx*cos(w.angle)+dy*sin(w.angle)<.957*d)continue;
      best=d;angle=Math.atan2((e.y-17-tip.y)/DEPTH,e.x-tip.x);
    }
    return angle;
  }
  step(w:World,dt:number){
    if(w.revive||this.stage==='done')return;
    this.elapsed+=dt;
    if(this.stage==='complete'){
      for(let i=0;i<this.fireAge.length;i++)this.fireAge[i]+=dt;
      if(this.elapsed>7){this.stage='done';w.watch=new Watch(w,this,this.save)}
      return;
    }
    if(this.stage==='burn'){this.burn(w,dt);return}
    if(this.stage==='road'){
      if(distance(w,camp)<264){
        this.enter('fight');this.offerMap=false;
      }else if(w.ticks%12===0){
        let best=Infinity,index=0;
        forestRoute.forEach((p,i)=>{const d=distance(w,p);if(d<best){best=d;index=i}});
        this.target=forestRoute[Math.min(index+(best>121?0:3),forestRoute.length-1)];
      }
    }
    if(this.stage!=='fight'){
      if(distance(w,camp)<620)for(const e of this.enemies)if(!e.inside)e.step(w,dt,false,this.rounds);
      return;
    }
    // A sighting or a shot alerts the settlement. Residents leave their
    // own doors independently of kills or the number of nearby guards.
    if(!this.alarm&&(w.sinceShot<.4||distance(w,camp)<162||this.enemies.some(e=>!e.inside&&distance(w,e)<114))){
      this.alarm=true;w.emit('cracky',camp.x,camp.y,.87,.61);
    }
    let mask=this.defeated;
    for(const e of this.enemies){
      if(e.inside){
        if(this.alarm||distance(w,e)<90)e.exit(dt);
        continue;
      }
      e.step(w,dt,this.alarm&&distance(w,e)<(e.shooter?251:185),this.rounds);
      if(!e.hp)mask|=1<<e.id;
    }
    if(mask!==this.defeated){
      this.defeated=mask;
      try{this.save?.setItem(patrolKey,'fight:'+mask)}catch{}
    }
    const living=this.enemies.filter(e=>e.hp);
    if(!living.length){
      this.rounds=[];this.enter('recover');return;
    }
    this.target=living.reduce((a,b)=>distance(w,a)<distance(w,b)?a:b);
    this.stepRounds(w,dt);
  }
  stepRounds(w:World,dt:number){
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
    if(this.stage==='complete'||this.stage==='done')return ['02   МИССИЯ ВЫПОЛНЕНА','Аптечка спасена. От лагеря остался пепел.'];
    if(this.stage==='recover')return ['ЛАГЕРЬ САХУРОВ','Забери аптечку у хижины.'];
    if(this.stage==='bottle')return ['БУТЫЛКА У ЯЩИКОВ','Подбери коктейль Молотова на земле.'];
    if(this.stage==='ignite')return ['ПОДОЖГИ ХИЖИНУ','Нажми на бутылку или наведи мышь на крышу и отпусти G.'];
    if(this.stage==='burn')return ['ПОЖАР   '+this.fireAge.filter(t=>t>=6.5).length+' / 4','Отойди от огня! Крыши обрушатся.'];
    if(!w.ammo.old&&w.gun==='old'&&!w.paw&&!w.buggy?.driving)
      return ['ОДНОЗАРЯДНЫЙ',w.reload?'Вставляем патрон…':'Возьми пистолет в лапу для перезарядки'];
    if(this.stage==='road'){
      if(this.offerMap&&this.elapsed<12)return ['АДА  •  ПО РАЦИИ','Открой карту (M). Я отметила путь к сахурам.'];
      if(this.elapsed<6)return ['АДА  •  ПО РАЦИИ','Сахуры утащили ящик лекарств! Их следы ведут в лес.'];
      return ['К ЛЕСНОМУ ЛАГЕРЮ   '+Math.ceil(distance(w,camp)/5)+' м',w.y< -1090?'У поворота сверни в просеку на запад.':w.buggy?.driving?'На развилке поверни на север.':'Садись в багги и следуй за стрелкой.'];
    }
    return ['ПОСЕЛЕНИЕ   '+(8-this.enemies.filter(e=>e.hp).length)+' / 8',
      w.buggy?.driving?'Выйди из багги или тарань охрану.':this.enemies.some(e=>e.state==='aim')?'Дробовик! Кувырком в сторону!':'Держись за ящиками. Стреляй после их залпа.'];
  }
}
