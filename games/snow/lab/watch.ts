import {Lifeboat} from './lifeboat';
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
// the player back to the previous waypoint halfway across the channel.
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
export const west=points([[401,-1334],[285,-1302],[150,-1350],...routes[3].filter(([,y])=>y<=-1210).reverse(),[inlet.x,inlet.y]]);
const ridge=points([[inlet.x,inlet.y],...routes[4].slice(6,49)]);
const north=points([...routes[4].slice(48),...routes[0].filter(([,y])=>y< -2480),[gate.x,gate.y]]);
const towPath=channel.slice().reverse();
const stages=['search','aid','tow','pass','fight','cell','tower','lens','pilot','home','done'] as const;
type Stage=typeof stages[number];
type Save=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const crew=[[-119,-66,1],[116,48,0],[-132,24,0],[109,-64,1],[5,-126,0]];
export class Watch{
  stage:Stage='search';
  elapsed=0;
  target:XY=inlet;
  private defeated=0;
  private arrived=false;
  readonly boat=new Lifeboat();
  readonly raft={...keeper};
  charge=0;
  jam=0;
  running=false;
  get powered(){return this.stage==='cell'||this.stage==='tower'||this.stage==='lens'||this.lensView||this.stage==='done'}
  constructor(w:World,private patrol:Patrol,private save?:Save,restore=false){
    let saved='';
    if(restore)try{saved=save?.getItem(watchKey)??''}catch{}
    const [stage,mask]=saved.split(':');
    if(stages.includes(stage as Stage))this.stage=stage as Stage;
    if(stage==='fight')this.defeated=Number(mask)&31;
    if(stage==='pilot')this.boat.restore(clamp(parseInt(mask)||0,0,3));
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
  get initial(){return this.stage==='search'||this.stage==='aid'||this.stage==='tow'}
  get path(){
    switch(this.stage){
      case 'search':return west;
      case 'aid':return channel;
      case 'tow':return towPath;
      case 'pass':return ridge;
      case 'tower':return north;
      default:return [];
    }
  }
  get mapPoint(){
    if(this.stage==='search'||this.stage==='tow')return inlet;
    if(this.stage==='aid')return keeper;
    if(['pass','fight','cell'].includes(this.stage))return relay;
    return gate;
  }
  get dusk(){
    if(this.initial)return 0;
    if(this.stage==='pass')return .4*clamp(this.elapsed/16);
    if(this.stage==='fight'||this.stage==='cell')return .4;
    if(this.stage==='tower')return .4+.6*clamp(this.elapsed/16);
    return this.stage==='done'?0:1;
  }
  private persist(){
    const suffix=this.stage==='fight'?':'+this.defeated:this.stage==='pilot'?':'+this.boat.rescued:'';
    try{this.save?.setItem(watchKey,this.stage+suffix)}catch{}
  }
  private enter(w:World,s:Stage){
    this.stage=s;this.elapsed=0;this.target=this.mapPoint;this.persist();
    if(s==='fight')this.spawn();
    if(s==='search')w.emit('signal',w.x,w.y,.72,.95);
    if(s==='pass'||s==='cell'||s==='tower'||s==='aid'||s==='pilot')w.emit('signal',w.x,w.y,.73,1.14);
    if(s==='pass'||s==='tower')w.hp=3;
    if(s==='tower')this.patrol.enemies=[];
    w.destination=undefined;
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
    const start=s==='search'?west[0]:s==='tow'?{x:keeper.x+39,y:keeper.y+8}:s==='aid'||s==='pass'?inlet:near?{x:relay.x-29,y:relay.y+137}:gate;
    const car=s==='search'?{x:598,y:-1400}:near?{x:relay.x-127,y:relay.y+126}:
      s==='aid'||s==='pass'||s==='tow'?{x:-900,y:-1320}:{x:208,y:-2995};
    Object.assign(w.buggy!,car,{vx:0,vy:0,turn:0,driving:false,steer:0,speed:0,throttle:0,yaw:-Math.PI/2});
    Object.assign(w,start,{vx:0,vy:0,water:0,immersion:0,swimming:false,angle:-Math.PI/2,hp:3});
    this.elapsed=this.charge=this.jam=0;this.running=false;this.target=this.mapPoint;
    Object.assign(this.raft,keeper);
    this.patrol.rounds=[];w.shots=[];w.bursts.cancel();w.bursts.flights=[];w.bursts.clouds=[];
    if(s==='fight')this.spawn();
    if(this.active)this.arm(w);
    if(s==='lens'){
      w.room=new Room(homes.find(h=>h.tower)!);w.x=0;w.y=54;w.armed=w.equip=false;
    }
    if(this.lensView){
      const room=w.room=new Room(homes.find(h=>h.tower)!);
      room.setFloor(true);w.x=0;w.y=32;w.armed=w.equip=false;
    }
  }
  prompt(w:World){
    if(w.room?.climb||w.revive||w.buggy?.driving||w.swimming||w.jump||w.roll)return '';
    if(w.room){
      if(this.stage==='lens'&&w.room.upper&&Math.hypot(w.x,w.y-2)<54)return 'Зажечь маяк';
      return '';
    }
    if(this.stage==='aid'&&distance(w,keeper)<49)return 'Перевязать Яна';
    if(this.stage==='fight'&&!this.running&&distance(w,relay)<50)return this.jam?'Сбросить защиту':'Запустить генератор';
    if(this.stage==='cell'&&distance(w,relay)<50)return 'Вызвать экипаж';
    return '';
  }
  use(w:World){
    if(!this.prompt(w))return false;
    if(this.stage==='aid'){
      if(distance(w,keeper)<30)this.raft.x=w.x+(w.x<keeper.x?37:-37);
      this.enter(w,'tow');w.burst(keeper.x,keeper.y,22,'star',22,46);w.emit('action4',w.x,w.y,.8,1);
    }else if(this.stage==='fight'){
      this.running=true;this.jam=0;w.emit('tool',relay.x,relay.y,.86,.75);
    }else if(this.stage==='cell'){
      this.enter(w,'tower');w.burst(relay.x,relay.y,14,'star',14,54);
    }else{
      this.enter(w,'pilot');w.vx=w.vy=0;
      w.emit('horn',0,0,.66,1.12);
    }
    return true;
  }
  private rescue(w:World,k:Input,dt:number){
    if(this.stage==='home'){
      if(this.elapsed>=10){this.enter(w,'done');w.emit('signal',0,0,.7,1.4)}
      return;
    }
    if(this.elapsed<1.8)return;
    const count=this.boat.rescued;
    this.boat.move(w,k,dt);
    if(this.boat.rescued!==count)this.persist();
    if(this.boat.distance>=4)this.enter(w,'home');
  }
  private generator(w:World,dt:number){
    const p=this.patrol;
    let sabotage=false;
    for(const e of p.enemies){
      const rush=this.running&&!e.shooter;
      e.step(w,dt,rush||distance(w,e)<(e.shooter?220:119),p.rounds,rush?relay:undefined);
      if(!e.hp&&!(this.defeated&(1<<e.id))){this.defeated|=1<<e.id;this.persist()}
      if(rush&&e.hp&&e.state!=='stun'&&distance(e,relay)<36)sabotage=true;
    }
    p.stepRounds(w,dt);
    if(!this.running)return;
    this.jam=clamp(this.jam+dt*(sabotage?.34:-.6));
    if(this.jam===1){
      this.running=false;this.charge=Math.max(0,this.charge-.12);
      w.burst(relay.x,relay.y,18,'star',28,64);w.emit('cracky',relay.x,relay.y,.8,.73);return;
    }
    if(distance(w,relay)>215)return;
    this.charge+=dt/15;
    if(this.charge>=1){
      this.running=false;this.charge=1;p.rounds=[];
      for(const e of p.enemies)if(e.hp)e.hit(w,4,0,-1);
      w.burst(relay.x,relay.y,23,'star',42,135);w.emit('thump',relay.x,relay.y,.7,1.2);
      this.enter(w,'cell');
    }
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
    if(this.lensView){this.rescue(w,k,dt);return}
    if(w.room){
      if(this.stage!=='tower'&&this.stage!=='lens'){
        this.target={x:0,y:60};return;
      }
      if(w.room.home.tower&&this.stage==='tower')this.enter(w,'lens');
      this.target=w.room.home.tower?(w.room.upper?{x:0,y:2}:{x:106,y:-15}):{x:0,y:60};
      return;
    }
    if(this.stage==='lens'){this.target=gate;return}
    if(!this.path.length)this.target=this.mapPoint;
    else this.guide(w);
    if(this.stage==='search'&&(distance(w,inlet)<98||distance(w,keeper)<330))this.enter(w,'aid');
    if(this.stage==='aid'&&distance(w,keeper)<255&&!this.arrived){
      this.arrived=true;w.emit('horn',keeper.x,keeper.y,.4,1.55);
    }
    if(this.stage==='tow'){
      const d=distance(w,this.raft);
      if(d>39){
        const pull=clamp((d-39)/d)*Math.min(1,dt*14);
        this.raft.x=mix(this.raft.x,w.x,pull);this.raft.y=mix(this.raft.y,w.y,pull);
      }
      if(distance(w,inlet)<77&&distance(this.raft,inlet)<121&&!w.swimming){
        this.enter(w,'pass');this.arm(w);
      }
    }
    if(this.stage==='pass'&&distance(w,relay)<256)this.enter(w,'fight');
    if(this.stage==='fight')this.generator(w,dt);
    else if(this.stage==='cell')for(const e of this.patrol.enemies)e.step(w,dt,false,this.patrol.rounds);
  }
  caption(w:World){
    if(w.room&&(!w.room.home.tower||!this.lensView&&this.stage!=='lens'&&this.stage!=='tower'))return ['03   ДО РАССВЕТА','Выйди из дома, чтобы продолжить поиски.'];
    const t=this.elapsed,b=this.boat;
    switch(this.stage){
      case 'search':return t<5?['03   ДО РАССВЕТА','В эфире обрывки слов. «Ян… за бортом… трое…»']:
        t<11?['СКЕБОБ • БЕДСТВИЕ','У мангров дым! Я возьму шлюпку. Найди смотрителя.']:['СИГНАЛ БЕДСТВИЯ','Найди разбитую лодку в манграх.'];
      case 'aid':return ['КРАСНЫЙ ДЫМ',this.prompt(w)?'Ян теряет кровь. Используй аптечку из лагеря.':w.buggy?.driving?'Оставь багги у воды.':'Доплыви до разбитой лодки.'];
      case 'tow':return ['СПАСАТЕЛЬНЫЙ КРУГ','Тяни Яна к берегу. Держись протоки, круг на тросе.'];
      case 'pass':return t<5?['ЯН • ПОЛУЧЕН GLOCK','Мои ребята остались в море. Без маяка их не найти!']:
        t<11?['ЯН • РЕЗЕРВНОЕ ПИТАНИЕ','Сахуры заняли станцию. Запусти генератор на перевале.']:['СТАНЦИЯ НА ПЕРЕВАЛЕ','Доберись до резервного генератора.'];
      case 'fight':return !this.running?['РЕЗЕРВНОЕ ПИТАНИЕ',this.jam===1?'Сахуры замкнули цепь. Перезапусти генератор.':'Запусти генератор под антенной.']:
        ['ЗАРЯД   '+Math.floor(100*this.charge)+' %',distance(w,relay)>215?'Вернись к генератору.':this.jam>.02?'Сахуры рвут кабель! Отбей их от генератора.':'Защищай станцию, пока заряжается конденсатор.'];
      case 'cell':return ['ЭФИР ЧИСТ','Свяжись с экипажем через передатчик на станции.'];
      case 'tower':return t<5?['РАЦИЯ • МИША','Папа, ты слышишь? Нас трое в воде. Уже темнеет…']:
        t<11?['СКЕБОБ • НА ШЛЮПКЕ','Кнопик, дай мне свет! Я у рифов.']:['СЕВЕРНЫЙ МАЯК','Доберись до маяка. Питание восстановлено.'];
      case 'lens':return w.room?.climb?['СЕВЕРНЫЙ МАЯК',w.room.climb.down?'Спуск в зал смотрителя':'Подъём к линзе']:['ПЕРВЫЙ СВЕТ',!w.room?'Войди в маяк.':w.room.upper?'Включи линзу. Скебоб ждёт у рифов.':'Поднимись в фонарную комнату.'];
      case 'pilot':return b.rope?['СКЕБОБ • НА ПОМОЩЬ','Держись за трос!']:['НА БОРТУ '+b.rescued+'/3   •   КОРПУС '+b.hull+'/3',
        b.impact?'Удар о риф! Вернись на линию.':b.alongside?'Подведи шлюпку к спасательному кругу.':b.rescued===3?'Все на борту! Выведи шлюпку из рифов.':t<8?'Веди шлюпку пальцем, стиком или A и D.':'Обходи рифы и подбирай людей в кругах.'];
      case 'home':return t<4?['СКЕБОБ • У ПРИЧАЛА','Ян, встречай! Все трое с нами.']:t<7?['МИША • ПО РАЦИИ','Папа! Вижу тебя! Помаши ещё раз!']:['03   МИССИЯ ВЫПОЛНЕНА','Все трое спасены. Маяк снова освещает Корду.'];
      default:return ['',''];
    }
  }
}
