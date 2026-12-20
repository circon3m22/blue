import type {Room} from './buildings';
import {populate} from './populate';
import {north,limit,escarpment,grade,height,delta,trail,seaDistance,onPier} from './coast';
import {Buggy} from './buggy';
import {beachCrabs,type Crab} from './crabs';
import {rollDuration,rollSpeed,rollLift} from './roll';
import {Bursts,throwPath} from './burst';
import {bendTrees,layers,timberHeight} from './firs';
import {abs,clamp,cos,DEPTH,ease,floor,hash,hypot,max,min,mix,PI,rng,round,sin,stride,TAU,type XY} from './math';
import {Lounger} from './lounger';
import {depth,Reef,Ripples,shore,swash,swell} from './tide';


export type Placement=XY & {kind:PropKind;r:number;scale:number;variant:number};
export const crownHeight=(k:number)=>k>=10?60+(k%4)*8:k>=6?75+6*(k-6):64+k*6;
export type PropKind='fir'|'palm'|'stone'|'green'|'parasol'|'towel'|'cooler'|'stump'|'board'|'hut'|'tower'|'boat'|'gear';
export type Limb={height:number;x:number;stiffness:number;sign:number;phase:number;offset:number;speed:number;snow:number;depth:number};
export type Prop=XY & {kind:PropKind;variant:number;scale:number;r:number;limbs:Limb[];hp:number;fall:number;fallDir:number;bend:number;speed:number;phase:number;compression:number;seed:number;strength:number};
type Particle=XY & {z:number;vx:number;vy:number;vz:number;kind:string;life:number;age:number;seed:number};
type Print=XY & {angle:number;size:number;life:number;deep:number};
export type Gun='old'|'glock'|'ak'|'scatter';
export const spreadAngles=[-.24,-.16,-.08,0,.08,.16,.24];
const styles={
  old:{capacity:1,reload:1.35,delay:.32,life:.86,speed:390,sound:'thump',kick:1.5},
  glock:{capacity:17,reload:1.28,delay:.196,life:.75,speed:478,sound:'pop',kick:.68},
  ak:{capacity:30,reload:1.86,delay:.104,life:.72,speed:578,sound:'rattle',kick:.46},
  scatter:{capacity:1,reload:.94,delay:.71,life:.36,speed:402,sound:'thump',kick:2.1},
};
type Shot=XY & {gun:Gun;distance:number;life:number;angle:number;z:number};
type Ball=XY & {vx:number;vy:number;z:number;vz:number;spin:number};
export type Sound=(id:string,x:number,y:number,volume:number,rate?:number)=>void;
export const input=()=>({x:0,y:0,stick:false,gas:false,brake:false,sprint:false,jump:false,roll:false,punch:false,fire:false,toss:null as XY|null,release:false,target:null as XY|null,aim:null as number|null,focus:false});
export type Input=ReturnType<typeof input>;
const dt=1/120;
export const MAX_X=limit,MAX_Y=480;
export class World{
  private held=false;
  exploration?:import('./exploration').Exploration;
  watch?:import('./watch').Watch;
  patrol?:import('./patrol').Patrol;
  get targets(){return this.patrol?.enemies.length?[...this.crabs,...this.patrol.enemies.filter(e=>!e.inside)]:this.crabs}
  rescue?:import('./rescue').Rescue;
  room?:Room;
  destination?:XY&{name:string};
  buggy?:Buggy;
  bursts=new Bursts();
  crabs:Crab[]=[];
  hp=3;invulnerable=0;revive=0;
  hurt(dx:number,dy:number){
    if(this.invulnerable||this.hp<=0)return;
    this.hp--;this.invulnerable=1.6;this.vx+=dx*170;this.vy+=dy*170;
    this.shakeCam=2;this.emit('choppy',this.x,this.y,.47,.72);
    if(!this.hp)this.revive=1.1;
  }
  time=0; ticks=0;serial=0;
  x=0;y=0;vx=0;vy=0;angle=PI/4;moveX=0;moveY=0;
  gait=0;steps=0;run=0;jump=0;z=0;land=0;roll=0;rollWait=0;
  coat=0;sink=0;shake=0;stroke=0;immersion=0;swimming=false;wet=0;water=0;
  gun:Gun='glock';
  paw=false;
  ammo={old:1,glock:styles.glock.capacity,ak:styles.ak.capacity,scatter:styles.scatter.capacity};
  reload?:{gun:Gun;elapsed:number};
  get capacity(){return styles[this.gun].capacity}
  get reloadPhase(){return this.reload?.gun===this.gun?this.reload.elapsed/styles[this.gun].reload:0}
  get pump(){return ease(.48,.67,this.reloadPhase)*ease(.93,.67,this.reloadPhase)}
  muzzle?:()=>XY;
  flashes:(XY & {gun:Gun;angle:number;age:number;seed:number})[]=[];
  startReload(){
    if(this.paw||this.reload||this.buggy?.driving||this.swimming||this.ammo[this.gun]>=this.capacity)return;
    this.reload={gun:this.gun,elapsed:0};
  }
  private loadRound(){
    const r=this.reload;
    if(!r)return;
    if(r.gun!==this.gun||this.paw||this.swimming||this.buggy?.driving){
      this.reload=undefined;return;
    }
    if(this.roll||this.punch||this.bursts.preview)return;
    const prev=this.reloadPhase;
    r.elapsed+=dt;
    const phase=this.reloadPhase;
    const rack=r.gun==='scatter',pitch=r.gun==='glock'?1.21:rack?.8:.96;
    if(prev<.19&&phase>=.19)this.emit('action1',this.x,this.y,.37,pitch);
    if(prev<.59&&phase>=.59)this.emit(rack?'action3':'action2',this.x,this.y,.46,pitch);
    if(prev<.82&&phase>=.82)this.emit('action4',this.x,this.y,.42,pitch);
    if(phase>=1){
      this.ammo[r.gun]=this.capacity;
      this.sinceShot=min(this.sinceShot,.8);
      this.reload=undefined;
    }
  }
  punch=0;sinceShot=10;armed=false;equip=false;shakeCam=0;
  objects:Prop[]=[];chairs:Lounger[]=[];prints:Print[]=[];particles:Particle[]=[];shots:Shot[]=[];
  reef:Reef;balls:Ball[]=[];ripples:Ripples;
  onBreak?:(p:Prop)=>void;
  onSnow?:(x:number,y:number,r:number)=>void;
  random=rng(621);
  wind=.5;
  emit:Sound=()=>{};
  constructor(public winter:boolean,layout:Placement[]=[]){
    const R=rng(winter?314:891);
    const add=(kind:PropKind,x:number,y:number,r:number,scale=1,variant=floor(R()*4))=>{
      if(kind==='green'&&variant<12)variant=floor(hash(round(x),round(y))*12);
      if(!winter&&kind==='stone'){
        const region=height(x,y)>12?2:delta(x,y)>.4?1:0;
        variant=4+region*36+floor(hash(round(x*2)+11,round(y*3))*36);
      }
      const limbs:Limb[]=[];
      if(kind==='fir'){
        const rngFir=rng(variant*519+371);
        for(const shape of layers(variant)){
          limbs.push({height:-shape.tip[1]/2,x:shape.tip[0]/2,sign:shape.tip[0]>=0?1:-1,depth:shape.depth/2,
            phase:rngFir()*TAU,offset:0,speed:0,snow:.85+.15*rngFir(),stiffness:shape.stiffness});
        }
      }
      const seed=(Math.imul(round(x*32),73856093)^Math.imul(round(y*32),19349663)^variant)>>>0;
      const hp=kind==='gear'?2:kind==='palm'?5:kind==='fir'?(variant>=18?9:variant<9?6:4):Infinity;
      this.objects.push({kind,x,y,r:r*scale,scale,variant,bend:0,speed:0,phase:R()*TAU,limbs,hp,strength:hp,seed,compression:0,fall:0,fallDir:1});
    };
    if(winter){
      for(const p of layout)add(p.kind,p.x,p.y,p.r,p.scale,p.variant);
    }else{
      this.buggy=new Buggy();this.crabs=beachCrabs();
      const set=(x:number,y:number,k:number)=>{
        this.chairs.push(new Lounger(x-22,y+17,k,1),new Lounger(x+23,y+2,k,-1));
        add('parasol',x-7,y-10,3,1,k);add('cooler',x+2,y+22,6,1,k);
        add('towel',x-55,y+17,0,1,(k+1)%3);
        this.balls.push({x:x+52,y:y-26,z:8,vx:0,vy:0,vz:0,spin:0});
      };
      set(-75,-12,0);set(280,-109,1);set(-414,8,2);set(690,-35,0);set(-812,-122,1);
      add('board',-124,-41,5);
      const palm=(x:number,y:number,s:number,i:number)=>{
        add('palm',x,y,7,s,i);
        for(let j=0;j<4;j++)add('green',x+R()*41-20,y+R()*13-5,0,.62+R()*.57);
      };
      palm(-172,4,1.04,1);palm(-213,38,1.33,2);palm(66,-81,.95,2);
      palm(-37,-92,.81,1);palm(-154,136,1.1,1);
      palm(187,-92,1.18,3);
      for(let i=0;i<430;i++){
        const x=R()*2250-1125,y=shore(x)-140-R()*600;
        if(abs(x)<250&&y>-125||this.objects.some(o=>o.kind==='palm'&&hypot(o.x-x,o.y-y)<58))continue;
        if(R()<.54)palm(x,y,.76+R()*.57,floor(R()*4));else add('stone',x,y,9,.8+R());
      }
      for(let i=-1100;i<1100;i+=12+R()*15){
        const y=min(-94,shore(i)-123)+sin(i/56)*11;
        for(let j=0;j<3;j++)add('green',i+R()*18,y+R()*38-18,0,.7+R()*.92);
      }
      for(const [x,y] of [[172,7],[-226,102],[26,-116],[-170,98],[424,-7],[568,167],[-360,237],[-710,33],[-594,-60],[300,252]]){
        for(let i=0;i<10;i++){
          const xx=x+R()*64-32,yy=y+R()*31-16;
          add('stone',xx,yy,11,.34+R()*1.39);
          if(yy<shore(xx)-20)add('green',xx-9,yy+3,0,.47+R());
        }
      }
      this.objects=this.objects.filter(o=>o.y>-315&&!(o.x>865&&o.y<-207)&&!(o.y<-99&&trail(o.x,o.y)<50));
      populate(add);
      // A driver going straight through the first fork needs room to
      // react to the bend, including the length of the front bumper.
      this.objects=this.objects.filter(o=>!o.r||o.y< -665||o.y> -490||abs(o.x-13)>47);
    }
    this.reef=new Reef(this.objects.filter(p=>!winter&&p.kind==="stone"));
    this.ripples=new Ripples(this.reef);
    this.objects.sort((a,b)=>a.y-b.y);
  }
  cargo(x:number,y:number,scale:number,variant:number){
    const p:Prop={kind:'gear',x,y,scale,variant,r:10*scale,hp:2,strength:2,
      seed:this.serial++,limbs:[],fall:0,fallDir:1,bend:0,speed:0,phase:0,compression:0};
    this.objects=[...this.objects,p];
    return p;
  }
  // Props keep their ground anchor even when bending or falling. Rebuild
  // the spatial index only when blasts remove objects from the array.
  private indexed?:Prop[];
  private cells=new Map<number,Prop[]>();
  nearby(x:number,y:number,r:number){
    if(this.winter||this.objects.length<256)return this.objects;
    if(this.indexed!==this.objects){
      this.cells.clear();
      for(const p of this.objects){
        const id=floor(p.x/192)+64*floor(p.y/192);
        if(!this.cells.has(id))this.cells.set(id,[]);
        this.cells.get(id)!.push(p);
      }
      this.indexed=this.objects;
    }
    const result:Prop[]=[];
    for(let i=floor((x-r)/192);i<=floor((x+r)/192);i++)
    for(let j=floor((y-r)/192);j<=floor((y+r)/192);j++){
      const group=this.cells.get(i+64*j);
      if(group)result.push(...group);
    }
    return result;
  }
  burst(x:number,y:number,z:number,kind:string,count:number,force:number){
    for(let i=0;i<count;i++){
      const a=this.random()*TAU,v=(.25+this.random()*.75)*force;
      this.particles.push({kind,x,y,z,vx:cos(a)*v*.78,vy:sin(a)*v*.51,vz:v,life:kind==='chip'?1.5+this.random()*1.8:.36+this.random()*.52,age:0,seed:this.random()});
    }
  }
  print(x:number,y:number,size:number){
    if(this.winter){this.onSnow?.(x,y,size);return}
    if(onPier(x,y))return;
    const deep=this.wet;
    this.prints.push({x,y,angle:Math.atan2(this.moveY,this.moveX),size,life:38,deep});
    if(this.prints.length>650)this.prints.shift();
  }
  damage(p:Prop,power:number,dx:number){
    if(!Number.isFinite(p.hp)||p.hp<=0)return;
    p.hp-=power;
    if(p.kind==='gear'){
      if(p.variant>=6){
        p.variant=p.variant-p.variant%3+Math.min(2,Math.floor(p.strength-p.hp));
        p.r=Math.max(0,8+p.hp*3);
        this.burst(p.x,p.y,13,'chip',9,72);
        this.emit('cracky',p.x,p.y,.6,.84);
      }
      this.burst(p.x,p.y,8,'chip',p.hp<=0?24:5,59);
      if(p.hp<=0){p.r=0;this.emit('tool',p.x,p.y,.55,1.15)}
      return;
    }
    const palm=p.kind==='palm';
    this.burst(p.x,p.y,palm?55:29,palm?'leaf':'powder',11,46);
    p.speed+=Math.sign(dx||1)*power*9;
    this.burst(p.x,p.y,10,'chip',p.hp<=0?24:5,52);
    if(p.hp>0)return;
    p.r=0;this.onBreak?.(p);
    this.emit('tool',p.x,p.y,.74,.85);
    p.fall=.001;
    p.fallDir=Math.abs(dx)>.01?Math.sign(dx):Math.sign(p.x-this.x||1);
  }
  contact(side:number,landing=false){
    const x=this.x-this.moveY*side*3,y=this.y+this.moveX*side*2;
    const gain=landing?.73:.24+this.run*.14;
    if(this.water>.5){
      this.ripples.impulse(x,y,landing?4:1.75);
      this.emit(landing?'splash':'water',x,y,gain*.9);
      this.burst(x,y,1,'spray',landing?22:5,landing?78:45);
    }else{
      this.print(x,y,landing?6:3);
      const id=this.winter?'snow':'sand';
      this.emit(id,x+side*7,y,gain,landing?.74:1);
      this.burst(x,y,1,this.winter?'powder':'sand',landing?17:round(2+this.run*3+this.sink*.4),landing?45:24+this.run*12);
    }
  }
  collide(x:number,y:number,r:number,rx:number,ry:number){
    const dx=this.x-x,dy=(this.y-y)/DEPTH;
    const px=dx-clamp(dx,-rx,rx),py=dy-clamp(dy,-ry,ry);
    const d=hypot(px,py);
    if(d>=r)return false;
    const nx=d?px/d:0,ny=d?py/d:dy<0?-1:1;
    this.x+=nx*(r-d);this.y+=ny*(r-d)*DEPTH;
    const speed=min(0,this.vx*nx+this.vy*ny);
    this.vx-=speed*nx;this.vy-=speed*ny;return true;
  }
  step(keys:Input){
    const trigger=keys.fire&&!this.held;this.held=keys.fire;
    if(this.room){
      this.time+=dt;
      this.watch?.step(this,keys,dt);
      if(!this.watch?.lensView)this.room.move(this,keys,dt);
      return;
    }
    this.time+=dt;this.ticks++;
    if(this.ticks%12===1)this.exploration?.visit(this);
    for(let i=this.flashes.length-1;i>=0;i--)if((this.flashes[i].age+=dt)>.35)this.flashes.splice(i,1);
    this.invulnerable=max(0,this.invulnerable-dt);
    if(this.revive){
      this.revive=max(0,this.revive-dt);
      if(!this.revive){
        this.x=this.y=this.vx=this.vy=this.z=this.roll=this.jump=this.punch=0;
        this.hp=3;this.invulnerable=2.2;
        if(this.watch)this.watch.restart(this);else this.patrol?.restart(this);
        for(const c of this.crabs)if(c.hp>0){c.x=c.home;c.y=c.bank;c.state='patrol'}
      }else keys=input();
    }
    this.rescue?.step(this,dt);
    this.patrol?.step(this,dt);
    this.watch?.step(this,keys,dt);
    if(this.watch?.active){
      keys.toss=null;keys.release=false;this.bursts.cancel();
      if(this.watch.initial)this.gun='old';
    }
    if(this.patrol?.active){
      if(!this.patrol.canThrow){keys.toss=null;keys.release=false;this.bursts.cancel()}else this.bursts.payload='fire';
      this.gun='old';
      if(!this.patrol.issued)this.paw=true;
    }
    const t=this.time;
    if(!this.winter)this.wind=.46+.23*sin(t*.71)+.14*sin(t*1.41)+.09*sin(t*3)+(this.rescue?.storm??0)*(1.12+.32*sin(t*2.36));
    const ox=this.x,oy=this.y;
    const length=hypot(keys.x,keys.y),dx=keys.x/max(1,length),dy=keys.y/max(1,length);
    if(this.buggy?.driving){
      this.reload=undefined;
      this.bursts.step(this,dt);
      this.shakeCam=max(0,this.shakeCam-dt*12);
      this.sinceShot+=dt;
      this.buggy.step(this,keys,dt);
      this.environment();
      return;
    }
    this.water=this.winter?0:depth(ox,oy,t,this.rescue?.storm);
    this.swimming=this.water>(this.swimming?13:17)&&!this.jump;

    this.wet=this.water>1?1:max(0,this.wet-dt*.24);
    this.loadRound();
    this.sinceShot+=dt;
    this.land=max(0,this.land-dt*5);
    this.shakeCam=max(0,this.shakeCam-dt*12);
    this.rollWait=max(0,this.rollWait-dt);
    this.armed=!this.paw&&!keys.toss&&(this.reload!==undefined||this.equip||keys.fire||keys.focus||this.sinceShot<1.6)&&!this.roll&&!this.punch&&!this.swimming;
    if(!this.punch&&!this.roll){
      if(keys.toss)this.angle=Math.atan2(keys.toss.y/DEPTH,keys.toss.x);
      else if(this.armed&&keys.aim!==null)this.angle=keys.aim;
      else if(length>.1)this.angle=Math.atan2(dy,dx);
    }
    if(!this.punch&&!this.jump&&!this.swimming&&!this.roll){
      if(!this.winter&&keys.roll&&!this.rollWait){
        this.roll=.001;this.rollWait=.72;if(length>.1)this.angle=Math.atan2(dy,dx);
        this.emit(this.winter?'snow':'sand',ox,oy,.61,.7);
      }else if(!this.winter&&keys.jump){
        this.jump=.001;this.contact(0);
      }else if(keys.punch||this.paw&&keys.fire){
        this.punch=.001;
        if(length>.1)this.angle=Math.atan2(dy,dx);
        else this.faceNearby();
      }
    }
    keys.jump=keys.punch=keys.roll=false;
    this.bursts.preview=keys.toss&&!this.roll&&!this.swimming?throwPath(this,keys.toss):undefined;
    if(keys.toss&&keys.release){
      this.bursts.release(this,keys.toss);
      keys.toss=null;keys.release=false;
    }
    this.bursts.step(this,dt);
    const fx=cos(this.angle),fy=sin(this.angle);
    const sprint=keys.sprint&&length>.2;
    this.run=mix(this.run,+sprint,dt*9);
    if(this.punch){
      if(this.punch<.172&&this.punch+dt>=.172)this.impact(fx,fy);
      if(this.punch>.1&&this.punch<.18){this.vx+=fx*6;this.vy+=fy*6}
      if((this.punch+=dt)>.39)this.punch=0;
    }
    const style=styles[this.gun];
    const pull=this.gun==='old'?trigger:keys.fire;
    if(this.armed&&!this.ammo[this.gun])this.startReload();
    if(pull&&this.armed&&!this.reload&&this.sinceShot>=style.delay&&!this.punch&&!this.roll){
      const gun=this.gun,scatter=gun==='scatter',length=gun==='glock'?21:26;
      const z=15+this.z;
      // The sprite provides the projected tip. Lift it onto the projectile plane.
      const tip=this.muzzle?.()??{x:ox+fx*length,y:oy+fy*length*DEPTH-z};
      const x=tip.x,y=tip.y+z;
      const target=keys.target;
      const aim=target&&(target.x-x)*fx+(target.y-tip.y)*fy>2?
        Math.atan2((target.y-tip.y)/DEPTH,target.x-x):!target&&(gun==='old'||gun==='glock')&&this.patrol?this.patrol.assist(this,tip):this.angle;
      this.sinceShot=0;
      this.ammo[gun]--;
      const spread=scatter?spreadAngles:[gun==='ak'?(this.random()-.5)*.064:0];
      for(const offset of spread){
        this.shots.push({gun,x,y,z,distance:0,life:style.life,angle:aim+offset});
      }
      this.flashes.push({...tip,gun,angle:aim,age:0,seed:this.serial++});
      const eject=gun==='glock'?9:15;
      this.particles.push({kind:scatter?'shell':'brass',x:x-fx*eject,y:y-fy*eject*DEPTH,z,
        vx:-fy*44-fx*21,vy:fx*31-fy*15,vz:55+this.random()*25,life:1.6,age:0,seed:this.random()});
      this.emit(style.sound,x,y,scatter?.95:.76);this.shakeCam=style.kick;
      if(!this.ammo[gun])this.startReload();
    }
    // The prologue supplies motion from its terrain and story controller.
    // Aim, actions, hits, debris and the rendering coordinates are shared.
    if(!this.winter)this.moveOnBeach(ox,oy,dx,dy,fx,fy,t);
    this.buggy?.step(this,keys,dt);
    this.environment();
  }
  private environment(){
    const t=this.time;
    for(const p of this.objects){
      if(!p.fall)continue;
      const palm=p.kind==='palm';
      const height=(palm?crownHeight(p.variant):timberHeight(p.variant))*p.scale;
      const before=p.fall;
      p.fall+=dt/clamp(.46+height*.0034,.60,1.35);
      if(before<.67&&p.fall>=.67){
        this.burst(p.x+p.fallDir*height*.55,p.y,height*.6,palm?'leaf':'powder',20,52);
      }
      if(p.fall<1)continue;
      // Resolve the swept trunk against neighbouring objects before it
      // breaks into splinters. Damage decreases towards the hinge.
      const end=p.x+p.fallDir*height;
      const load=(q:XY)=>{
        const along=clamp((q.x-p.x)/(end-p.x));
        const dist=hypot(q.x-mix(p.x,end,along),(q.y-p.y)/DEPTH);
        return (1-clamp(dist/(10+along*14)))*along;
      };
      for(const q of this.objects){
        if(q===p||q.fall)continue;
        const k=load(q);if(!k)continue;
        if(q.kind==='green'){q.compression=1;q.speed+=p.fallDir*15;this.burst(q.x,q.y,5,'leaf',9,52)}
        if(q.kind==='palm'||q.kind==='fir')this.damage(q,Math.ceil(k*5),p.fallDir);
      }
      for(const chair of this.chairs){
        const k=load(chair);
        if(k&&!chair.broken)chair.hit(this,chair.x,chair.y,p.fallDir,0,120+k*185);
      }
      const steps=Math.ceil(height/13);
      for(let j=1;j<=steps;j++){
        const x=p.x+p.fallDir*j*height/steps;
        const water=palm&&depth(x,p.y,t)>1;
        this.burst(x,p.y,2,water?'spray':palm?'sand':'powder',8,45);
        this.burst(x,p.y,4,palm&&j>steps*.6?'leaf':'chip',4,58);
        if(water)this.ripples.impulse(x,p.y,4);
        else this.print(x,p.y,9);
      }
      this.shakeCam=max(this.shakeCam,1.6*ease(210,30,hypot(this.x-p.x,this.y-p.y)));
      this.emit('choppy',p.x,p.y,.88,.56);
      this.burst(p.x,p.y,4,'chip',20,90);
      p.kind='stump';p.r=7*p.scale;p.fall=p.bend=p.speed=0;p.limbs=[];
    }
    if(this.ticks%2===0)bendTrees(this,dt*2);
    for(const enemy of this.crabs)enemy.step(this,dt);
    this.physics();
  }
  private moveOnBeach(ox:number,oy:number,dx:number,dy:number,fx:number,fy:number,t:number){
    const slope=this.winter?0:grade(ox,oy,dx,dy);
    const speed=this.swimming?(45+28*this.run):(63+56*this.run)*(1+.36*ease(0,.16,this.rollWait))*clamp(1-slope*.78,.54,1.24)/Math.sqrt(1+slope*slope)*(1-clamp(this.water/24)*.54);
    const traction=this.jump?4:this.swimming?4.7:this.water>1?8:15;
    this.vx=mix(this.vx,dx*speed,dt*traction);this.vy=mix(this.vy,dy*speed,dt*traction);
    if(this.roll){
      const phase=this.roll/rollDuration,impulse=188*rollSpeed(phase);
      this.z=rollLift(phase)*.5;
      this.vx=fx*impulse;this.vy=fy*impulse;
      if(!this.z&&this.ticks%6===0){
        this.burst(ox,oy,1,this.winter?'powder':this.water?'spray':'sand',3,38);
        this.print(ox,oy,6);
      }
      if((this.roll+=dt)>=rollDuration){this.roll=this.z=0;this.land=1}
    }
    if(this.jump){
      this.jump+=dt;this.z=294*this.jump*(.63-this.jump);
      if(this.jump>=.63){this.jump=this.z=0;this.land=1;this.contact(0,true)}
    }
    const current=this.water>3&&!this.jump?(-6+11*cos(t*1.6+ox*.012))*ease(3,14,this.water):0;
    // Wave momentum points up the local beach slope. The weaker return
    // flow pulls away from shore as the surf drains around the player.
    let pushX=0,pushY=0;
    if(!this.winter&&this.water>1&&!this.jump){
      const storm=this.rescue?.storm??0,d=seaDistance(ox,oy);
      const gradientX=(seaDistance(ox+2,oy)-seaDistance(ox-2,oy))*.25;
      const gradientY=(seaDistance(ox,oy+2)-seaDistance(ox,oy-2))*.25;
      const phase=sin(d*.129+t*2.05+ox*.012);
      const push=(11+storm*37)*ease(1,9,this.water)*(clamp((phase-.34)*1.6)-.22);
      pushX=-gradientX*push;pushY=-gradientY*push;
      if(storm&&phase>.86&&this.ticks%9===0)this.burst(ox,oy,5,'spray',5,52);
    }
    this.x=clamp(ox+dt*(this.vx+pushX+current*.26),-MAX_X,MAX_X);
    this.y=clamp(oy+dt*(this.vy*DEPTH+pushY+current),north,MAX_Y);
    const wall=escarpment(this.x,this.y);
    if(wall){
      const cross=this.vx*wall.x+this.vy*wall.y;
      if(cross*grade(ox,oy,wall.x,wall.y)>0||escarpment(ox,oy)===undefined){
        this.vx-=wall.x*cross;this.vy-=wall.y*cross;
        this.x=ox+this.vx*dt;this.y=oy+this.vy*dt*DEPTH;
      }
    }
    if(this.rescue){
      const hull=this.rescue.ship;
      this.collide(hull.x,hull.y-12,9,122,16);
    }
    for(const chair of this.chairs){
      if(this.z<14&&!chair.broken)this.collide(chair.x,chair.y,8,10,21);
      chair.update(this,dt);
    }
    for(const p of this.nearby(this.x,this.y,132)){
      if(p.kind==='hut'||p.kind==='tower'){
        this.collide(p.x,p.y-29,9,p.r,29/DEPTH);continue;
      }
      if(abs(p.x-this.x)>85||abs(p.y-this.y)>74)continue;
      if(p.kind==='green'){
        const dx=p.x-this.x,dy=(p.y-this.y)/DEPTH;
        const contact=ease(21*p.scale+7,3,hypot(dx,dy))*ease(20*p.scale,5,this.z);
        const dir=clamp(dx/10+this.vx/180,-1,1);
        const target=contact*dir*(this.roll?.96:.61);
        p.speed+=((target-p.bend)*112-p.speed*13)*dt;
        p.bend=clamp(p.bend+p.speed*dt,-1,1);
        p.compression=mix(p.compression,contact*(this.roll?.8:.55),dt*(contact?18:6));
        continue;
      }
      if(p.r&&!(this.z>13&&['stone','stump','cooler'].includes(p.kind))){
        const hit=this.collide(p.x,p.y,p.r+6,0,0);
        if(hit&&this.roll&&p.speed===0)p.speed=15*fx;
      }
    }
    const dz=height(this.x,this.y)-height(ox,oy);
    const dist=hypot(this.x-ox,(this.y-oy)/DEPTH,dz);
    if(dist>.02){
      this.moveX=mix(this.moveX,(this.x-ox)/dist,.19);
      this.moveY=mix(this.moveY,(this.y-oy)/DEPTH/dist,.19);
    }
    const walk=clamp(dist/dt/43);
    this.gait=mix(this.gait,this.jump||this.roll?0:walk,dt*18);
    if(!this.jump&&!this.roll&&!this.swimming){
      const old=floor(this.steps*2);
      this.steps+=dist/stride;
      if(floor(this.steps*2)!==old&&walk>.15)this.contact(old%2?1:-1);
    }
    if(this.swimming){
      const old=floor(this.stroke/PI);
      this.stroke+=dt*(2+walk*6+this.run*2);
      if(old!==floor(this.stroke/PI)){
        const sign=old%2?1:-1;
        this.ripples.impulse(ox-fy*sign*12,oy+fx*sign*8,2+walk);
        this.burst(ox-fy*sign*10,oy+fx*sign*7,1,'spray',4,28);
        this.emit('splash',ox-fy*sign*16,oy,.1+walk*.16,1.23);
      }
    }
    this.immersion=mix(this.immersion,clamp(this.water,0,17)+(this.swimming?swell(ox,seaDistance(ox,oy),t)*(.72+(this.rescue?.storm??0)*1.5):0),dt*13);
    if(this.ticks%3===0&&seaDistance(this.x,this.y)>-150)this.ripples.step(this.x,this.y,t);
    if(this.ticks%6===0){
      for(const p of this.nearby(this.x,this.y,350)){
        if(p.kind!=='stone'||abs(p.x-this.x)>350||abs(p.y-this.y)>235)continue;
        const d=seaDistance(p.x,p.y);
        if(d<0||sin(d*.129+t*2.05+p.x*.012)<.74)continue;
        const xx=p.x+p.r*(this.random()-.45),yy=p.y+p.r*.6;
        if(this.reef.distance(xx,yy)<-2)continue;
        const storm=this.rescue?.storm??0;
        this.burst(xx,yy,2,'surf',2+round(storm*5),46+storm*56+this.random()*42);
        this.ripples.impulse(xx,yy,1.3);
        if(this.random()<.033)this.emit('splash',xx,yy,.17,.81);
      }
    }
  }
  faceNearby(){
    let best=36;
    const point=(p:XY,r:number)=>{
      const dx=p.x-this.x,dy=(p.y-this.y)/DEPTH,len=hypot(dx,dy)-r;
      if(len<best){best=len;this.angle=Math.atan2(dy,dx)}
    };
    for(const e of this.targets)if(e.hp)point(e,18);
    for(const c of this.chairs)if(!c.broken)point(c,14);
    for(const p of this.objects)if(p.r&&(p.kind==='palm'||p.kind==='fir'))point(p,p.r);
    for(const b of this.balls)point(b,6);
  }
  impact(fx:number,fy:number){
    const x=this.x+fx*16,y=this.y+fy*12;
    this.emit('swing',this.x,this.y,.25);
    for(const e of this.targets)if(e.hp&&hypot(e.x-x,(e.y-y)/DEPTH)<22){
      e.hit(this,2,fx,fy);this.shakeCam=1.1;return;
    }
    for(const c of this.chairs){
      if(hypot(max(0,abs(c.x-x)-12),max(0,abs(c.y-y)-17))<12){
        c.hit(this,x,y,fx,fy,117+this.run*55);this.shakeCam=2;return;
      }
    }
    for(const p of this.objects){
      if(p.kind==='green'&&hypot(p.x-x,p.y-y)<20*p.scale){
        p.speed+=9*Math.sign(fx||p.x-this.x||1);p.compression=.52;
        this.burst(p.x,p.y,10,'leaf',6,52);
      }
    }
    for(const p of this.objects){
      if(!p.r||p.kind==='stump'||hypot(p.x-x,p.y-y)>p.r+12)continue;
      this.shakeCam=1.5;
      p.speed=(fx||.6)*33;
      for(const b of p.limbs)b.speed+=(b.sign>0?1:-1)*36;
      this.damage(p,2,fx);this.emit('choppy',x,y,.6,.77);return;
    }
    for(const b of this.balls)if(hypot(b.x-x,b.y-y)<18){b.vx=fx*164;b.vy=fy*118;b.vz=124;this.emit('choppy',x,y,.5,1.45)}
  }
  physics(){
    const t=this.time;
    for(const b of this.balls){
      const dx=b.x-this.x,dy=(b.y-this.y)/DEPTH,d=hypot(dx,dy)||1;
      if(d<15&&abs(b.z-10-this.z)<18){
        b.vx=dx/d*max(41,hypot(this.vx,this.vy)*1.25);b.vy=dy/d*max(32,hypot(this.vx,this.vy));b.vz=41;
      }
      const wet=depth(b.x,b.y,t)>3;
      b.vz+=dt*(wet?(8+sin(t*3)*2-b.z)*80-9*b.vz:-265);
      if(wet)b.vy+=dt*(22*cos(t*1.6+b.x*.012)-3);
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.spin+=b.vx*dt/9;
      if(!wet&&b.z<=8){b.z=8;b.vz=abs(b.vz)*.51}
      const drag=b.z>8.5&&!wet?.999:.979;b.vx*=drag;b.vy*=drag;
    }
    for(let i=this.shots.length-1;i>=0;i--){
      const s=this.shots[i],dx=cos(s.angle),dy=sin(s.angle);
      const travel=dt*styles[s.gun].speed;
      // On the first tick also test the space occupied by the barrel.
      // Otherwise the muzzle can protrude past an adjacent enemy or trunk.
      const ax=s.distance?s.x:this.x,ay=s.distance?s.y:this.y;
      s.distance+=travel;
      s.x+=dx*travel;s.y+=dy*travel*DEPTH;s.life-=dt;
      const ux=s.x-ax,uy=(s.y-ay)/DEPTH,length2=ux*ux+uy*uy||1;
      const intersects=(p:XY,r:number)=>{
        if(abs(p.x-s.x)>abs(ux)+r||abs(p.y-s.y)>(abs(uy)+r)*DEPTH)return false;
        const vx=p.x-ax,vy=(p.y-ay)/DEPTH;
        const dot=vx*ux+vy*uy;
        if(dot<0)return false;
        const along=min(1,dot/length2);
        if((vx-ux*along)**2+(vy-uy*along)**2>r*r)return false;
        s.x=ax+ux*along;s.y=ay+uy*along*DEPTH;
        return true;
      };
      let hit=false;
      for(const e of this.targets)if(e.hp&&(
        'shooter' in e?s.z<52&&[0,17,32].some(offset=>intersects({x:e.x,y:e.y-offset},14)):
        s.z<29&&intersects(e,15))){
        e.hit(this,s.gun==='old'?2:1,dx,dy);hit=true;break;
      }
      if(!hit)for(const b of this.balls)if(abs(b.z-s.z)<13&&intersects(b,10)){
        b.vx=dx*189;b.vy=dy*126;b.vz=134;hit=true;break;
      }
      if(!hit)for(const c of this.chairs)if(!c.broken&&s.z<24&&intersects(c,16)){
        c.hit(this,s.x,s.y,dx,dy,97);hit=true;break;
      }
      if(!hit)for(const p of this.nearby(s.x,s.y,130)){
        if(!p.r||p.kind==='stump')continue;
        if(!intersects(p,p.r+2)&&!(this.patrol&&p.kind==='gear'&&intersects({x:p.x,y:p.y-11},p.r+2)))continue;
        p.speed=(dx||.8)*26;
        for(const limb of p.limbs)limb.speed+=23;
        this.damage(p,1,dx);this.emit('choppy',p.x,p.y,.49);hit=true;break;
      }
      if(hit||s.life<0){
        if(hit){
          this.burst(s.x,s.y,s.z,this.winter?'powder':'chip',7,55);
          this.burst(s.x,s.y,s.z,'spark',4,92);
        }
        else if(!this.winter&&depth(s.x,s.y,t)>1){this.ripples.impulse(s.x,s.y,4);this.burst(s.x,s.y,0,'spray',10,47)}
        this.shots.splice(i,1);
      }
    }
    for(let i=this.particles.length-1;i>=0;i--){
      const f=this.particles[i];
      f.age+=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vz-=dt*(f.kind==='powder'?139:240);f.z+=f.vz*dt;
      if(f.kind==='powder')f.vx+=(this.wind*24-f.vx)*dt*3;
      if(f.z<=0&&['chip','shell','brass'].includes(f.kind)){
        f.z=.1;
        if(!this.winter&&depth(f.x,f.y,t)>1){
          if(f.vz<-35)this.ripples.impulse(f.x,f.y,.75);
          f.vx=this.wind*4;f.vy=-3;f.vz=0;
        }else if(f.vz<-35){f.vz*=-.34;f.vx*=.64;f.vy*=.64}
        else f.vx=f.vy=f.vz=0;
      }
      if(f.age>=f.life||f.z<=0)this.particles.splice(i,1);
    }
    if(this.ticks%12===0)this.prints=this.prints.filter(f=>(f.life-=.1)>0&&(this.winter||depth(f.x,f.y,t)<.38));
  }
}
