import {Patrol,patrolKey} from './patrol';
import {front,waveEnergy} from './breaker';
import {routes,pier} from './coast';
import {cos,DEPTH,hypot,ease} from './math';
import type {XY} from './math';
import type {World,Prop} from './world';

const key='korda.storm.v1';
const radio={x:33,y:-7},dock={x:pier.x,y:pier.y};
export const lamp={x:1692,y:pier.y};
const road=[...routes[0].filter(p=>p[1]>-520),...routes[1]].map(([x,y])=>({x,y}));
const dist=(a:XY,b:XY)=>hypot(a.x-b.x,(a.y-b.y)/DEPTH);
type Stage='call'|'run'|'pier'|'signal'|'arrival'|'done';
type Save=Pick<Storage,'getItem'|'setItem'|'removeItem'>;

export class Rescue{
  stage:Stage='call';
  elapsed=0;
  target:XY=radio;
  pulses=0;
  cooldown=0;
  storm=0;
  crest=0;
  private swept=false;
  private checkpoint=false;
  private lastDeath=false;
  readonly cargo:Prop[]=[];
  private save?:Save;
  constructor(w:World,reset=false,storage?:Save){
    let saved='';
    try{
      this.save=storage??localStorage;
      if(reset){this.save.removeItem(key);this.save.removeItem(patrolKey)}
      saved=this.save.getItem(key)??'';
    }catch{}
    if(saved==='done'){this.stage='done';this.checkpoint=true;this.restore(w);w.patrol=new Patrol(w,this.save)}
    if(saved==='arrival'){this.checkpoint=true;this.restore(w);w.x=1670;this.enter(w,'arrival')}
    if(saved==='run')this.enter(w,'run');
    if(saved==='pier'||saved==='signal'){
      this.checkpoint=true;
      this.restore(w);
      this.enter(w,saved);
    }
  }
  private restore(w:World){
    Object.assign(w.buggy!,{driving:false,x:this.checkpoint?1310:13,y:this.checkpoint?-800:-52,
      yaw:this.checkpoint?0:-Math.PI/2,vx:0,vy:0,speed:0,turn:0,steer:0,throttle:0});
    w.x=this.checkpoint?1405:0;w.y=this.checkpoint?-800:0;
    w.vx=w.vy=w.water=w.immersion=0;w.swimming=false;
    this.crest=0;
  }
  private enter(w:World,stage:Stage){
    this.stage=stage;this.elapsed=0;
    if(stage==='run')this.target=road[0];
    if(stage==='signal')this.target=lamp;
    if(stage==='run'){
      // The cargo washes onto the road. Use the same breakable objects as
      // the village so that ramming, shots and grenades all work here.
      for(const i of [10,24,35]){
        const [x,y]=routes[1][i];
        for(const side of [-1,1])w.cargo(x+side*3,y+side*10,1.08,i%2);
      }
    }
    if(stage==='pier'){
      this.checkpoint=true;
      w.hp=3;
      for(const x of [1490,1580,1645]){
        const p=w.cargo(x,-801,1,6+this.cargo.length*3);
        p.hp=p.strength=3;p.r=17;
        this.cargo.push(p);
      }
    }
    if(stage==='signal')w.hp=3;
    if(stage==='done')w.patrol=new Patrol(w,this.save);
    if(stage==='arrival')w.emit('signal',w.x,w.y,.9,1.4);
    try{this.save?.setItem(key,stage==='arrival'?'done':stage)}catch{}
  }
  get ship(){
    const q=this.stage==='done'?1:this.stage==='arrival'?ease(0,8.4,this.elapsed):0;
    return {x:1718+436*(1-q),y:-840-86*(1-q)**2,speed:4*q*(1-q)};
  }
  get surge(){return this.stage==='pier'?1:this.stage==='signal'?ease(1.25,0,this.elapsed):0}
  get needle(){return .5-.5*cos(this.elapsed*3.1)}
  get aligned(){return Math.abs(this.needle-.5)<.2}
  prompt(w:World){
    if(w.room||w.revive||w.buggy?.driving||w.swimming)return '';
    if(this.stage==='call'&&dist(w,radio)<46)return 'Ответить Аде';
    if(this.stage==='signal'&&dist(w,lamp)<40)return 'Дать сигнал';
    return '';
  }
  use(w:World){
    if(!this.prompt(w))return false;
    if(this.stage==='call'){
      this.enter(w,'run');w.emit('signal',w.x,w.y,.7);
    }else if(!this.cooldown){
      this.cooldown=.36;
      if(this.aligned){
        this.pulses++;
        w.burst(lamp.x,lamp.y,25,'star',16,58);
        w.emit('signal',lamp.x,lamp.y,.8,1+this.pulses*.13);
        if(this.pulses===3)this.enter(w,'arrival');
      }else w.emit('tool',lamp.x,lamp.y,.4,.65);
    }
    return true;
  }
  private wave(w:World,dt:number){
    if(!this.crest){
      if(w.x<1420||w.x>1700||Math.abs(w.y+800)>55)return;
      this.crest=1770;this.swept=false;
      w.emit('splash',w.x+50,-800,.45,.6);
    }
    const prev=this.crest;
    this.crest-=dt*(84+27*ease(1420,1710,this.crest));
    if(w.ticks%4===0){
      for(const side of [-1,1]){
        const y=-800+side*24;
        w.ripples.impulse(this.crest,y,2.4);
      }
    }
    // Each outer piling sheds a short fan of spindrift as the bore passes.
    for(let x=pier.x+43*4;x<pier.end;x+=43){
      for(const side of [-1,1]){
        const y=pier.y+side*18;
        if(front(prev,y,this.cargo)>x&&front(this.crest,y,this.cargo)<=x){
          w.ripples.impulse(x,y+side*4,4);
          w.burst(x,y,7,'spray',8,66);
        }
      }
    }
    for(const p of this.cargo){
      if(p.hp>0&&prev>p.x+13&&this.crest<=p.x+13){
        w.burst(p.x+12,p.y,14,'spray',43,114);
        w.emit('splash',p.x,p.y,.6,.8);
      }
    }
    if(prev>1700&&this.crest<=1700)w.emit('splash',1650,-800,.87,.66);
    const dx=w.x-front(this.crest,w.y,this.cargo);
    if(!this.swept&&Math.abs(dx)<13&&Math.abs(w.y+800)<33&&waveEnergy(this.crest,w.y)>.25){
      this.swept=true;
      w.burst(w.x,w.y,3,'spray',27,85);
      if(!w.buggy?.driving&&!w.roll&&w.z<6&&!w.invulnerable){
        w.hurt(-1,0);w.vx=-248;
      }
    }
    if(this.crest<1410)this.crest=0;
  }
  step(w:World,dt:number){
    if(this.stage==='done'||w.room)return;
    if(w.revive){this.lastDeath=true;return}
    if(this.lastDeath){
      this.lastDeath=false;
      if(this.stage!=='call')this.restore(w);
    }
    const prev=this.elapsed;
    this.elapsed+=dt;
    this.cooldown=Math.max(0,this.cooldown-dt);
    if(this.stage==='call')return;
    if(this.stage==='arrival'){
      this.storm=1-ease(0,5,this.elapsed);
      for(const at of [1,2.1,3.4,4.2])if(prev<at&&this.elapsed>=at)w.emit('splash',lamp.x+40,lamp.y,.65);
      if(prev<6.6&&this.elapsed>=6.6)w.emit('horn',lamp.x,lamp.y,.75);
      if(this.elapsed>13)this.enter(w,'done');
      return;
    }
    this.storm=Math.min(1,this.storm+dt*.22);
    if(this.stage==='signal'){
      // Residual whitewater drains off the planks without another hit.
      if(this.crest){
        this.crest-=dt*67*this.surge;
        if(!this.surge||this.crest<1410)this.crest=0;
      }
      return;
    }
    if(this.stage==='run'){
      if(w.ticks%12===0){
        let best=Infinity,nearest=0;
        road.forEach((p,i)=>{const d=dist(w,p);if(d<best){best=d;nearest=i}});
        this.target=road[Math.min(road.length-1,nearest+(best>125?0:3))];
      }
      if(dist(w,dock)<105||w.x>1390&&w.x<1760&&Math.abs(w.y+800)<66){
        this.enter(w,'pier');return;
      }
    }else{
      const blocked=this.cargo.filter(p=>p.hp>0);
      this.target=blocked.reduce<XY>((a,b)=>dist(w,a)<dist(w,b)?a:b,blocked[0]??lamp);
      if(!blocked.length){this.enter(w,'signal');return}
      this.wave(w,dt);
    }
  }
  get active(){return this.stage!=='done'&&this.stage!=='arrival'}
  get mapPoint(){return this.stage==='call'?radio:this.stage==='signal'?lamp:dock}
  caption(w:World){
    const t=this.elapsed;
    switch(this.stage){
      case 'call':return t<5?['01   ТРИ ВСПЫШКИ','Ада вызывает тебя по рации…']:['01   ТРИ ВСПЫШКИ','Ответь на вызов у багги'];
      case 'run':
        if(t<5)return ['АДА  •  «ЧЕТВЕРГ»','Нас несёт на рифы! Дай три вспышки с восточного пирса.'];
        if(hypot(w.x,w.y)<247)return ['К ВОСТОЧНОМУ ПИРСУ','Садись в багги или иди по тропе'];
        return ['ДО ПИРСА   '+Math.ceil(dist(w,dock)/5)+' м',w.buggy?.driving?'Разгоняйся и тарань ящики!':'Держись тропы к деревне'];
      case 'pier':
        if(dist(w,dock)>365)return ['ВОСТОЧНЫЙ ПИРС','Вернись к причалу в деревне'];
        if(w.buggy?.driving)return ['ВОСТОЧНЫЙ ПИРС','Выйди из багги у причала'];
        if(this.crest&&Math.abs(w.y+800)<42&&Math.abs(front(this.crest,w.y,this.cargo)-w.x-36)<48)return ['ВОЛНА!','Прыгай или сделай кувырок!'];
        return ['РАСЧИСТИ ПИРС   '+this.cargo.filter(p=>p.hp<=0).length+' / 3','Разбей завалы лапой или оружием'];
      case 'signal':return ['СИГНАЛ   '+this.pulses+' / 3',dist(w,lamp)<40?'Нажимай в зелёной зоне':'Доберись до огня в конце пирса'];
      case 'arrival':return t<7?['АДА  •  «ЧЕТВЕРГ»','Вижу три вспышки! Иду на твой свет.']:t<10?['01   МИССИЯ ВЫПОЛНЕНА','«Четверг» прошёл рифы.']:['АДА  •  ВОСТОЧНЫЙ ПИРС','Спасибо, Кнопик. Теперь лекарства попадут в деревню.'];
      default:return ['',''];
    }
  }
}
