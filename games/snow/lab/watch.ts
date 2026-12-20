import {beacon,routes} from './coast';
import {homes,Room} from './buildings';
import {distance,Sahur} from './sahur';
import {abs,clamp,mix,sin,type XY} from './math';
import type {World,Input} from './world';
import type {Patrol} from './patrol';

export const watchKey='korda.watch.v1';
export const inlet={x:-966,y:-1330},keeper={x:-1290,y:-1460},relay={x:-828,y:-2158};
const gate={x:beacon.x,y:beacon.y+23};
// Resample even the hand-drawn parts of the path. Long gaps would send
// the compass back to the previous waypoint halfway across the channel.
function points(nodes:number[][]){
  const out:XY[]=[];
  for(let i=1;i<nodes.length;i++){
    const [x,y]=nodes[i-1],[u,v]=nodes[i];
    const count=Math.ceil(Math.hypot(u-x,v-y)/32);
    for(let j=0;j<count;j++)out.push({x:mix(x,u,j/count),y:mix(y,v,j/count)});
  }
  const [x,y]=nodes[nodes.length-1];out.push({x,y});
  return out;
}
export const channel=points([[inlet.x,inlet.y],[-1218,-1329],[keeper.x,keeper.y]]);
const west=points([[401,-1334],[285,-1302],[150,-1350],...routes[3].filter(([,y])=>y<=-1210).reverse(),[-964,-1328]]);
const ridge=[...channel.slice().reverse(),...points([[inlet.x,inlet.y],...routes[4].slice(6,49)])];
const north=points([...routes[4].slice(48),...routes[0].filter(([,y])=>y< -2480),[gate.x,gate.y]]);
const stages=['search','aid','pass','fight','cell','tower','lens','pilot','home','done'] as const;
type Stage=typeof stages[number];
type Save=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const crew=[[-73,-68,1],[57,63,0],[-105,35,0],[90,-24,1],[21,-112,0]];
export class Watch{
  stage:Stage='search';
  elapsed=0;
  target:XY=inlet;
  private defeated=0;
  private arrived=false;
  private lit=false;
  channel=0;
  progress=0;
  beam=0;
  aim?:number;
  private drift=0;
  constructor(w:World,private patrol:Patrol,private save?:Save,restore=false){
    let saved='';
    if(restore)try{saved=save?.getItem(watchKey)??''}catch{}
    const [stage,mask]=saved.split(':');
    if(stages.includes(stage as Stage))this.stage=stage as Stage;
    if(stage==='fight')this.defeated=Number(mask)&31;
    if(stage==='pilot')this.channel=clamp(Number(mask)||0,0,2);
    // Keep the water channel, the ridge switchback and both approach paths clear.
    w.objects=w.objects.filter(p=>{
      if(!['stone','fir','palm','green'].includes(p.kind))return true;
      if(distance(p,relay)<188||distance(p,keeper)<83)return false;
      if(p.x< -933&&p.x> -1300&&channel.some(v=>distance(v,p)<49))return false;
      if(p.x> -105&&p.x<430&&abs(p.y-(-1384+p.x*.18))<55)return false;
      return true;
    });
    for(const [x,y] of [[-45,43],[46,-48],[-72,-17],[70,16],[-16,-89]]){
      w.cargo(relay.x+x,relay.y+y,1.14,0);
    }
    if(restore)this.restart(w);
    else this.enter(w,'search');
  }
  get active(){return this.stage!=='done'&&this.stage!=='home'}
  get lensView(){return this.stage==='pilot'||this.stage==='home'}
  get initial(){return this.stage==='search'||this.stage==='aid'}
  get path(){
    switch(this.stage){
      case 'search':return west;
      case 'aid':return channel;
      case 'pass':return ridge;
      case 'tower':return north;
      default:return [];
    }
  }
  get mapPoint(){
    if(this.stage==='search')return inlet;
    if(this.stage==='aid')return keeper;
    if(['pass','fight','cell'].includes(this.stage))return relay;
    return gate;
  }
  buoy(i:number){return [-.57,.54,-.24][i]+(.046+.039*i)*sin(this.elapsed*1.21+2.3*i)}
  get bearing(){return this.buoy(Math.min(2,this.channel))}
  get dusk(){
    if(this.initial)return 0;
    if(this.stage==='pass')return .4*clamp(this.elapsed/16);
    if(this.stage==='fight'||this.stage==='cell')return .4;
    if(this.stage==='tower')return .4+.6*clamp(this.elapsed/16);
    return this.stage==='done'?0:1;
  }
  get aligned(){return abs(this.beam-this.bearing)<.158}
  private persist(){
    const suffix=this.stage==='fight'?':'+this.defeated:this.stage==='pilot'?':'+this.channel:'';
    try{this.save?.setItem(watchKey,this.stage==='home'?'done':this.stage+suffix)}catch{}
  }
  private enter(w:World,s:Stage){
    this.stage=s;this.elapsed=0;this.target=this.mapPoint;this.persist();
    if(s==='fight')this.spawn();
    if(s==='search')w.emit('signal',w.x,w.y,.72,.95);
    if(s==='pass'||s==='cell'||s==='tower'||s==='aid'||s==='pilot')w.emit('signal',w.x,w.y,.73,1.14);
    if(s==='pass'||s==='tower')w.hp=3;
    if(w.destination?.name==='Цель задания')w.destination=undefined;
    if(s==='home')w.emit('horn',w.x,w.y,.82,.91);
  }
  private spawn(){
    this.patrol.enemies=crew.flatMap(([dx,dy,gunner],id)=>this.defeated&(1<<id)?[]:
      [new Sahur(id,relay.x+dx,relay.y+dy,!!gunner)]);
  }
  private arm(w:World){
    w.paw=false;w.equip=true;w.gun=this.initial?'old':'glock';
    w.ammo[w.gun]=w.capacity;w.reload=undefined;
  }
  restart(w:World){
    const s=this.stage,near=s==='fight'||s==='cell'||s==='tower';
    const start=s==='search'?west[0]:s==='aid'?inlet:s==='pass'?keeper:near?{x:relay.x-29,y:relay.y+137}:gate;
    const car=s==='search'?{x:598,y:-1400}:near?{x:relay.x-127,y:relay.y+126}:
      s==='aid'||s==='pass'?{x:-900,y:-1320}:{x:208,y:-2995};
    Object.assign(w.buggy!,car,{vx:0,vy:0,turn:0,driving:false,steer:0,speed:0,throttle:0,yaw:-Math.PI/2});
    Object.assign(w,start,{vx:0,vy:0,water:0,immersion:0,swimming:false,angle:-Math.PI/2,hp:3});
    this.elapsed=this.progress=this.drift=0;this.target=this.mapPoint;
    this.patrol.rounds=[];w.shots=[];w.bursts.cancel();w.bursts.flights=[];w.bursts.clouds=[];
    if(s==='fight')this.spawn();
    if(this.active)this.arm(w);
    if(s==='lens'){
      w.room=new Room(homes.find(h=>h.tower)!);w.x=0;w.y=54;w.armed=w.equip=false;
    }
    if(s==='pilot'){
      const room=w.room=new Room(homes.find(h=>h.tower)!);
      w.x=106;w.y=-7;room.use(w);w.x=0;w.y=32;w.armed=w.equip=false;
    }
  }
  prompt(w:World){
    if(w.revive||w.buggy?.driving||w.swimming||w.jump||w.roll)return '';
    if(w.room){
      if(this.stage==='lens'&&w.room.upper&&Math.hypot(w.x,w.y-2)<54)return 'Зажечь маяк';
      return '';
    }
    if(this.stage==='aid'&&distance(w,keeper)<49)return 'Применить аптечку';
    if(this.stage==='cell'&&distance(w,relay)<46)return 'Взять аккумулятор';
    return '';
  }
  use(w:World){
    if(!this.prompt(w))return false;
    if(this.stage==='aid'){
      this.enter(w,'pass');this.arm(w);
      w.burst(keeper.x,keeper.y,22,'star',22,46);w.emit('action4',w.x,w.y,.8,1);
    }else if(this.stage==='cell'){
      this.enter(w,'tower');w.burst(relay.x,relay.y,14,'star',14,54);
    }else{
      this.enter(w,'pilot');this.beam=0;w.vx=w.vy=0;
    }
    return true;
  }
  private guide(w:World){
    if(w.ticks%12)return;
    const path=this.path;
    if(!path.length)return;
    let nearest=0;
    for(let i=1;i<path.length;i++)if(distance(w,path[i])<distance(w,path[nearest]))nearest=i;
    this.target=path[Math.min(path.length-1,nearest+(distance(w,path[nearest])>95?0:3))];
  }
  step(w:World,k:Input,dt:number){
    if(w.revive||this.stage==='done')return;
    this.elapsed+=dt;
    if(this.lensView){
      if(this.stage==='home'){
        if(this.elapsed>8){this.enter(w,'done');w.emit('signal',0,0,.7,1.4)}
        return;
      }
      if(abs(k.x)>.08){this.aim=undefined;this.beam=clamp(this.beam+k.x*dt*1.08,-1,1)}
      else if(this.aim!==undefined)this.beam=mix(this.beam,this.aim,dt*10);
      if(this.aligned&&!this.lit)w.emit('tool',w.x+this.beam*80,w.y,.38,1.27);
      this.lit=this.aligned;
      if(this.aligned){
        this.drift=0;this.progress+=dt/(2.8+.36*this.channel);
        if(this.progress>=1){
          this.progress=0;this.channel++;this.aim=undefined;
          w.emit('signal',0,0,.8,.83+this.channel*.21);
          if(this.channel===3)this.enter(w,'home');else this.persist();
        }
      }else if((this.drift+=dt)>.85)this.progress=Math.max(0,this.progress-dt*.17);
      return;
    }
    if(w.room){
      if(this.stage!=='tower'&&this.stage!=='lens'){
        this.target={x:0,y:60};return;
      }
      if(w.room.home.tower&&this.stage==='tower')this.enter(w,'lens');
      this.target=w.room.home.tower?(w.room.upper?{x:0,y:2}:{x:106,y:-41}):{x:0,y:60};
      return;
    }
    if(this.stage==='lens'){this.target=gate;return}
    if(this.stage==='cell')this.target=relay;
    this.guide(w);
    if(this.stage==='search'&&(distance(w,inlet)<98||distance(w,keeper)<330))this.enter(w,'aid');
    if(this.stage==='aid'||this.stage==='pass'){
      const d=distance(w,keeper);
      if(d<255&&!this.arrived){this.arrived=true;w.emit('horn',keeper.x,keeper.y,.4,1.55)}
      if(this.stage==='pass'&&distance(w,relay)<256)this.enter(w,'fight');
    }
    if(this.stage!=='fight')return;
    const p=this.patrol;
    for(const e of p.enemies){
      e.step(w,dt,distance(w,e)<(e.shooter?245:187),p.rounds);
      if(!e.hp&&!(this.defeated&(1<<e.id))){this.defeated|=1<<e.id;this.persist()}
    }
    const living=p.enemies.filter(e=>e.hp);
    if(!living.length){
      p.rounds=[];p.enemies=[];this.enter(w,'cell');return;
    }
    this.target=living.reduce((a,b)=>distance(w,a)<distance(w,b)?a:b);
    p.stepRounds(w,dt);
  }
  caption(w:World){
    if(w.room&&(!w.room.home.tower||!this.lensView&&this.stage!=='lens'&&this.stage!=='tower'))return ['03   СЛЕПОЙ ФАРВАТЕР','Выйди на улицу и следуй за стрелкой.'];
    const t=this.elapsed;
    switch(this.stage){
      case 'search':return t<5?['03   СЛЕПОЙ ФАРВАТЕР','Ада на связи! Маяк погас. У рифов застрял рыбацкий катер.']:
        t<11?['АДА  •  ПО РАЦИИ','Смотритель успел подать сигнал из мангров. Похоже, он ранен.']:['ЗАПАДНАЯ ПРОТОКА','Следуй по карте к дыму у воды. Аптечка у тебя.'];
      case 'aid':return ['КРАСНЫЙ ДЫМ',this.prompt(w)?'Ян ранен. Перевяжи руку аптечкой из лагеря.':w.buggy?.driving?'Оставь багги на берегу и плыви к шлюпке.':'Переплыви протоку. У шлюпки ждёт смотритель.'];
      case 'pass':return t<5?['СМОТРИТЕЛЬ • ЯН','Спасибо за перевязку. На том катере мой сын. Помоги ему!']:
        t<12?['ЯН  •  ПОЛУЧЕН GLOCK','Сахуры унесли аккумулятор маяка на перевал. Возьми мой пистолет.']:['НА ПЕРЕВАЛ',distance(w,inlet)>175&&w.x< -1160&&w.y> -1570?'Плыви обратно к багги.':'Поднимись по западной дороге. Рыбаки в море ждут света.'];
      case 'fight':return ['ПЕРЕВАЛ   '+(5-this.patrol.enemies.filter(e=>e.hp).length)+' / 5',this.patrol.enemies.some(e=>e.state==='aim')?'Уходи от залпа кувырком!':'Верни аккумулятор. Ящики прикроют от дроби.'];
      case 'cell':return ['ПЕРЕВАЛ СВОБОДЕН','Забери жёлтый аккумулятор у антенны.'];
      case 'tower':return t<6?['ЯН  •  ПО РАЦИИ','Аккумулятор цел? Неси его наверх, в фонарную комнату!']:['СЕВЕРНЫЙ МАЯК','Вези аккумулятор на север. Вход в маяк с юга.'];
      case 'lens':return ['ФОНАРНАЯ КОМНАТА',!w.room?'Зайди в маяк с южной стороны.':w.room.upper?'Подойди к линзе в центре и подключи аккумулятор.':'Справа лестница. Поднимись к линзе.'];
      case 'pilot':return ['ФАРВАТЕР   '+(this.channel+1)+' / 3',this.aligned?'Держи свет на буйке. Катер идёт!':'Веди луч за золотым буйком. Стик, A и D или касание.'];
      case 'home':return t<4?['АДА  •  ПО РАЦИИ','Вижу катер! Они прошли рифы. Все шестеро целы!']:['03   МИССИЯ ВЫПОЛНЕНА','Сын Яна по рации — «Папа, мы дома!»'];
      default:return ['',''];
    }
  }
}
