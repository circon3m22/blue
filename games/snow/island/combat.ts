// Fixed 120 Hz arcade encounters. No random drops, external services or save writes.
type XY = { x:number; y:number };
type Role = 'crab'|'blueCrab'|'runner'|'bulwark'|'weaver'|'warden';
type Phase = 'walk'|'wind'|'strike'|'rest'|'stun'|'open'|'turn';
type Pattern = 'lane'|'ring';
type Action = 'paw'|'roll'|'pulse';
type Skill = 'sureStep'|'widePulse'|'trailSense'|'afterStep'|'clearNote';
export const TALENTS:readonly {id:Skill;name:string;label:string;needs?:Skill}[]=[
 {id:'sureStep',name:'Лёгкий шаг',label:'Новый кувырок через 0,60 с вместо 0,72.'},
 {id:'widePulse',name:'Широкое эхо',label:'Импульс достигает 104 шагов вместо 84.'},
 {id:'trailSense',name:'Следопыт',label:'Карта показывает доступный короткий путь.'},
 {id:'afterStep',name:'Из-под лапы',label:'Лапа достаёт дальше сразу после кувырка.',needs:'sureStep'},
 {id:'clearNote',name:'Чистая нота',label:'Резонатор готов через 3,2 с вместо 4.',needs:'widePulse'}
];
const ROSTER:Record<Role, readonly [number,number,number,number,number]> = {
 crab:[2,37,76,30,142],blueCrab:[4,46,66,30,139],runner:[4,56,86,29,120],
 bulwark:[6,34,114,26,158],weaver:[4,40,120,46,146],warden:[24,38,132,44,212]
};
const GROUPS:Record<string,readonly Role[]>={drift_crab:['crab'],sluice_crab:['blueCrab','weaver'],bridge_crew:['runner','bulwark'],keeper:['warden'],shellPool:['crab','blueCrab'],mangroveChime:['weaver'],quarryTrail:['runner','bulwark']};
// Quiet optional nests sit off the marked routes, not between an objective and its interaction radius.
const NESTS=[{id:'shellPool',x:1075,y:3730},{id:'mangroveChime',x:2245,y:2730},{id:'quarryTrail',x:3930,y:1470}];
const nestAt=(id:string|null)=>NESTS.find(n=>n.id===id);
const BIG='#eed39c', INK='#182e39', LIGHT='#fff5cf', TAU=Math.PI*2;
const DASH_STEP=178/120, BODY=18, RING_START=6, RING_TRAVEL=76, RING_HALF=10, GAP=.64;
const waveRadius=(progress:number)=>RING_START+RING_TRAVEL*progress;
const G:Record<Role,string>={crab:'Клешень',blueCrab:'Синий клешень',runner:'Ходок',bulwark:'Щиток',weaver:'Звонарь',warden:'Сторож створа'};
interface Enemy extends XY{
 id:number;kind:Role;hp:number;max:number;phase:Phase;left:number;span:number;vx:number;vy:number;home:XY;pattern:Pattern;chain:boolean;flash:number;hit:boolean;stage:number;gap:number;steps:number;
}
export interface CombatContext{
 player:XY;dx:number;dy:number;facing:XY;dt:number;time:number;attack:boolean;roll:boolean;pulse:boolean;
 encounter:string|null;milestones:number;deepWater?:boolean; riding?:boolean; mobile?:boolean; hasResonator?:boolean; visible?:(x:number,y:number)=>boolean;
 say:(s:string)=>void; save:()=>void;warp:(x:number,y:number)=>void; respawn:()=>void; move:(dx:number,dy:number)=>void;
 worldMove:(x:number,y:number,dx:number,dy:number)=>XY; sound?:(k:string)=>void;
}
export interface Combat{
 hp:number; milestones:number; learned:Skill[]; assist:boolean; encounter:string|null; cleared:boolean; enemies:Enemy[];ticks:number; carry:number; grace:number; safe:number; lastStrike:number;
 action:Action|null; age:number; lockX:number; lockY:number; extend:boolean; buffered:Action|null;bufferLeft:number; dodgeCd:number;echoCd:number;after:number;
 fx:{kind:'paw'|'pulse'|'shell'|'sand'|'dust'|'damage'|'counter';x:number;y:number;age:number;angle:number;size:number}[];
 rested:Set<string>;pending:Set<Action>; deaths:number; hint:string;hintLeft:number;
}
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
const unit=(x:number,y:number,fx=1,fy=0):XY=>{let h=Math.hypot(x,y);return h>.00001?{x:x/h,y:y/h}:{x:fx,y:fy}};
const dist=(a:XY,b:XY)=>Math.hypot(a.x-b.x,a.y-b.y);
const near=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const learned=(c:Combat,id:Skill)=>c.learned.includes(id);
export function createCombat(saved?:unknown):Combat{
 const raw=saved&&typeof saved==='object'?saved as Record<string,unknown>:{};
 const ids=Array.isArray(raw.skills)?raw.skills:[];
 const learned:Skill[]=[];
 for(const a of TALENTS) if(ids.includes(a.id)&&(!a.needs||learned.includes(a.needs))&&learned.length<3)learned.push(a.id);
 return {hp:3,milestones:0,learned,assist:raw.assist===true,encounter:null,cleared:false,enemies:[],ticks:0,carry:0,grace:0,safe:0,lastStrike:-1000,
 action:null,age:0,lockX:1,lockY:0,extend:false,buffered:null,bufferLeft:0,dodgeCd:0,echoCd:0,after:0,fx:[],rested:new Set(),pending:new Set(),deaths:0,hint:'',hintLeft:0};
}
export function combatSave(c:Combat){return {skills:[...c.learned],assist:c.assist}}
export function setAssist(c:Combat,v:boolean){c.assist=v===true}
export function selectSkill(c:Combat,id:string){
 const s=TALENTS.find(s=>s.id===id); if(!s||learned(c,s.id)||c.learned.length>=c.milestones||(s.needs&&(c.milestones<2||!learned(c,s.needs))))return false;
 c.learned.push(s.id);return true;
}
export function resetSkills(c:Combat){const changed=!!c.learned.length;c.learned=[];return changed}
function enter(e:Enemy,s:Phase,n:number){e.phase=s;e.left=n;e.span=n;e.hit=false}
function note(c:Combat,t:string,n=115){c.hint=t;c.hintLeft=n}
function fx(c:Combat,kind:Combat['fx'][number]['kind'],p:XY,angle:number,size:number){
 if(c.fx.length>=30)c.fx.shift();c.fx.push({kind,...{x:p.x,y:p.y},age:0,angle,size});
}
function shifted(k:CombatContext,p:XY,x:number,y:number):XY{
 const n=Math.max(1,Math.ceil(Math.hypot(x,y)/8));let q={x:p.x,y:p.y};
 for(let j=0;j<n;j++){const v=k.worldMove(q.x,q.y,x/n,y/n);if(!v||!finite(v.x)||!finite(v.y))break;q={x:v.x,y:v.y};}
 return q;
}
function clearPath(k:CombatContext,a:XY,b:XY){return dist(shifted(k,a,b.x-a.x,b.y-a.y),b)<3}
function mob(c:Combat,k:CombatContext,kind:Role,i:number):Enemy{
 const nest=nestAt(c.encounter);
 const front=unit(k.facing?.x||0,k.facing?.y||0);const dir=Math.atan2(front.y,front.x)+(i===0?0:1.55);
 let p={...k.player},best=0;
 for(const offset of [0,.5,-.5,1.3,-1.3,2.1,-2.1,Math.PI]){
   const d=i===0?62:78;const candidate=shifted(k,k.player,d*Math.cos(dir+offset),d*Math.sin(dir+offset));
   const score=dist(k.player,candidate);if(score>best){best=score;p=candidate;}if(score>d-4)break;
 }
 if(nest){const a=i===0?-.8:1.55;p=shifted(k,nest,Math.cos(a)*20,Math.sin(a)*20);}
 return {id:i,kind,...p,hp:ROSTER[kind][0],max:ROSTER[kind][0],home:{...p},phase:'walk',left:0,span:0,
 vx:-front.x,vy:-front.y,pattern:'lane',chain:false,flash:0,hit:false,stage:0,gap:dir,steps:0};
}
function begin(c:Combat,k:CombatContext,id:string|null){
 c.encounter=id;c.cleared=false;c.grace=96;c.lastStrike=c.ticks-100;c.enemies=(id&&GROUPS[id]||[]).map((r,i)=>mob(c,k,r,i));
 c.action=null;c.age=0;c.buffered=null;c.bufferLeft=0;c.pending.clear();c.fx=[];c.hint='';c.hintLeft=0;
 c.dodgeCd=0;c.echoCd=0;c.safe=0;c.after=0;c.hp=3;
}
export function combatView(c:Combat){
 const boss=c.enemies.find(e=>e.kind==='warden'&&e.hp>0);
 const other=c.enemies.find(e=>e.hp>0&&e.phase==='wind'&&e.kind!=='warden');
 const pair=c.enemies.filter(e=>e.hp>0);
 const lure=pair.length>1&&pair.some(e=>e.kind==='runner'||e.kind==='blueCrab')&&pair.some(e=>e.kind==='weaver'||e.kind==='bulwark');
 const prompt=c.hintLeft>0?c.hint:boss?(boss.phase==='open'?'Створка раскрыта · ударь лапой':boss.pattern==='ring'&&boss.phase==='wind'?'Звон · дай импульс или встань на боковую метку':boss.phase==='wind'?'Шаг вбок или перекат навстречу створке':c.cleared?'':'Смотри на разметку Сторожа'):other?G[other.kind]+(other.pattern==='ring'?' · в разрыве кольца безопасно':' · отойди вбок с полосы'):lure?'Встань так, чтобы рывок задел напарника':'';
 return {hp:c.hp,points:Math.max(0,c.milestones-c.learned.length),skills:TALENTS.map(s=>({...s,owned:learned(c,s.id),available:!learned(c,s.id)&&c.milestones>c.learned.length&&(!s.needs||c.milestones>=2&&learned(c,s.needs))})),
  encounter:c.encounter,cleared:c.cleared,assist:c.assist,pulseReady:c.echoCd<=0,pulseSeconds:c.echoCd/120,rollReady:c.dodgeCd<=0,trailSense:learned(c,'trailSense'),
  prompt,urgentPrompt:!!(c.encounter&&!c.cleared&&(c.hintLeft>0||boss?.phase==='wind'||boss?.phase==='open'||other)),
  action:c.action,actionAge:c.age,invulnerable:c.safe>0||rollSafe(c),deaths:c.deaths,bossHp:boss?.hp??0};
}
function rollSafe(c:Combat){return c.action==='roll'&&c.age>=7&&c.age<=37}
function start(c:Combat,k:CombatContext,a:Action){
 if(a==='roll'&&(c.dodgeCd||k.deepWater)||a==='pulse'&&(c.echoCd||!(k.hasResonator??c.milestones>=1)))return false;
 const face=a==='roll'&&Math.hypot(k.dx,k.dy)>.05?unit(k.dx,k.dy):unit(k.facing?.x||0,k.facing?.y||0,c.lockX,c.lockY);
 c.lockX=face.x;c.lockY=face.y;c.age=0;c.action=a;
 c.extend=a==='paw'&&c.after>0&&learned(c,'afterStep');
 if(a==='roll'){c.dodgeCd=learned(c,'sureStep')?72:86;c.after=0;}
 if(a==='pulse')c.echoCd=learned(c,'clearNote')?384:480;
 if(a==='paw')c.after=0;
 return true;
}
function openBoss(e:Enemy){e.chain=false;enter(e,'open',212)}
function hit(c:Combat,k:CombatContext){
 const p=k.player,face=Math.atan2(c.lockY,c.lockX);let facing=face;
 if(k.mobile){
  let candidate:Enemy|undefined,ang=100;
  for(const e of c.enemies)if(e.hp>0&&dist(e,p)<=44&&clearPath(k,p,e)){
   const a=near(Math.atan2(e.y-p.y,e.x-p.x),face);if(a<ang&&a<80*Math.PI/180){ang=a;candidate=e}
  }
  if(candidate){const d=Math.atan2(candidate.y-p.y,candidate.x-p.x)-face;facing+=Math.max(-25*Math.PI/180,Math.min(25*Math.PI/180,Math.atan2(Math.sin(d),Math.cos(d))));}
 }
 const rr=c.extend?42:34;fx(c,'paw',p,facing,rr);k.sound?.('swing');
 const eligible=c.enemies.filter(e=>e.hp>0&&dist(e,p)<=rr&&near(Math.atan2(e.y-p.y,e.x-p.x),facing)<=Math.PI*55/180&&clearPath(k,p,e));
 eligible.sort((a,b)=>near(Math.atan2(a.y-p.y,a.x-p.x),facing)-near(Math.atan2(b.y-p.y,b.x-p.x),facing)||dist(a,p)-dist(b,p)||a.id-b.id);
 const e=eligible[0];if(!e)return;
 if(e.kind==='warden'&&e.phase!=='open'||e.kind==='bulwark'&&!['rest','stun'].includes(e.phase)&&near(Math.atan2(p.y-e.y,p.x-e.x),Math.atan2(-e.vy,-e.vx))>Math.PI/3){
   note(c,e.kind==='warden'?'Дождись раскрытия створки':'Щит спереди · обойди створку');fx(c,'shell',e,facing,13);k.sound?.('block');return;
 }
 e.hp=Math.max(0,e.hp-2);e.flash=18;fx(c,'shell',e,facing,17);k.sound?.('hit');
 if(!e.hp){fx(c,'sand',e,facing,24);return;}
 if(e.kind==='warden'){
   const stage=e.hp<=8?2:e.hp<=16?1:0;
   if(stage!==e.stage){e.stage=stage;e.chain=false;enter(e,'turn',108);note(c,stage===1?'Вторая створка · слушай звон':'Третья створка · полоса, затем звон',144);}
 }else if(!['bulwark'].includes(e.kind)&&e.phase!=='stun')enter(e,'stun',25);
}
function pulse(c:Combat,k:CombatContext){
 const r=learned(c,'widePulse')?104:84;fx(c,'pulse',k.player,0,r);k.sound?.('pulse');
 for(const e of c.enemies){
  if(e.hp<=0||dist(e,k.player)>r||!clearPath(k,k.player,e))continue;
  if(e.kind==='warden'){
   if(e.phase==='wind'&&e.pattern==='ring'){openBoss(e);note(c,'Звон снят · теперь лапой!',96);}
  }else if(e.phase!=='stun'&&(e.kind!=='bulwark'||e.phase==='rest'))enter(e,'stun',54);
 }
}
function tickPlayer(c:Combat,k:CombatContext){
 for(const a of ['safe','dodgeCd','echoCd','after','grace','hintLeft'] as const)if(c[a]>0)c[a]--;
 const next=c.pending.has('roll')?'roll':c.pending.has('pulse')?'pulse':c.pending.has('paw')?'paw':null;c.pending.clear();
 if(c.bufferLeft>0&&--c.bufferLeft===0)c.buffered=null;
 if(next){if(!c.action)start(c,k,next);else {c.buffered=next;c.bufferLeft=12;}}
 if(!c.action)return;
 c.age++;
 if(c.action==='roll'){
  if(c.age>=4&&c.age<=43){const s=1.6*Math.sin(Math.PI*(c.age-3)/41);k.move(c.lockX*s,c.lockY*s);}
  if(c.age%10===2)fx(c,'dust',k.player,0,9);
 }else if(c.action==='paw'&&c.age===21)hit(c,k);
 else if(c.action==='pulse'&&c.age===24)pulse(c,k);
 if(c.age>=(c.action==='roll'?55:c.action==='paw'?47:40)){
  if(c.action==='roll')c.after=31;
  c.action=null;c.age=0;const b=c.buffered;c.buffered=null;c.bufferLeft=0;if(b)start(c,k,b);
 }
}
// The first actual contact consumes a sweep, even if it missed because of a roll.
// Ordinary stepping out of the paint does not grant invulnerability or a counter.
function contact(c:Combat,k:CombatContext,e:Enemy){
 if(e.hit||!clearPath(k,k.player,e))return;
 if(rollSafe(c)){
  e.hit=true;
  if(!c.safe&&c.age>=12&&c.age<=24){
   if(e.kind==='warden')openBoss(e);else enter(e,'stun',100);
   fx(c,'counter',e,0,24);note(c,e.kind==='warden'?'Точный перекат! Створка раскрыта':'Точный перекат! Теперь лапой',108);k.sound?.('block');
   return;
  }
  fx(c,'dust',k.player,0,11);return;
 }
 if(c.safe){e.hit=true;return;}
 e.hit=true;c.hp--;c.safe=108;fx(c,'damage',k.player,0,22);k.sound?.('hurt');note(c,'Попадание · отступи из разметки',80);
}
function chargeClash(c:Combat,k:CombatContext,e:Enemy,from:XY){
 if(e.hit||(e.kind!=='runner'&&e.kind!=='blueCrab'))return false;
 for(const foe of c.enemies){
  if(foe.hp<=0||(foe.kind!=='bulwark'&&foe.kind!=='weaver')||foe.phase==='stun')continue;
  // Only an approaching charge, not two actors idling on the same spot.
  if(dist(e,foe)>BODY||dist(e,foe)>=dist(from,foe)-.05||!clearPath(k,e,foe))continue;
  enter(e,'stun',87);enter(foe,'stun',120);fx(c,'counter',foe,0,24);k.sound?.('block');
  note(c,foe.kind==='bulwark'?'Ходок сбил щит! Бей лапой':'Синий клешень сбил Звонаря!',110);return true;
 }
 return false;
}
function walk(k:CombatContext,e:Enemy,x:number,y:number){const p=k.worldMove(e.x,e.y,x,y);if(p&&finite(p.x)&&finite(p.y)){e.x=p.x;e.y=p.y;e.steps+=Math.hypot(x,y);}}
function tickEnemy(c:Combat,k:CombatContext,e:Enemy){
 if(e.hp<=0)return;if(e.flash>0)e.flash--;
 const p=k.player, d=dist(e,p),v=unit(p.x-e.x,p.y-e.y,e.vx,e.vy),boss=e.kind==='warden';
 const [_,speed,warn,attack,rest]=ROSTER[e.kind];const ring=e.pattern==='ring';
 if(e.phase==='walk'){
  if(!boss&&dist(p,e.home)>160){
   const h=unit(e.home.x-e.x,e.home.y-e.y);if(dist(e,e.home)>2)walk(k,e,h.x*speed/120,h.y*speed/120);return;
  }
  if(k.visible&&!k.visible(e.x,e.y))return;
  if(d>(boss?34:e.kind==='weaver'?53:33)){e.vx=v.x;e.vy=v.y;walk(k,e,v.x*speed/120,v.y*speed/120);}
  // Distinct start times prevent simultaneous hits, even across mixed telegraph lengths.
  const occupied=c.enemies.filter(n=>n!==e&&n.hp&&(n.phase==='wind'||n.phase==='strike')).length;
  const wind=warn+(c.assist?30:0), impact=c.ticks+wind;
  if(d<=(boss?59:e.kind==='weaver'?68:46)&&!c.grace&&occupied<(c.assist?1:2)&&Math.abs(impact-c.lastStrike)>=42&&clearPath(k,e,p)){
   e.vx=v.x;e.vy=v.y;e.pattern=e.kind==='weaver'||boss&&(e.stage===1||e.stage===2&&e.chain)?'ring':'lane';
   e.gap=Math.atan2(v.y,v.x)+Math.PI/2;c.lastStrike=impact;enter(e,'wind',wind);k.sound?.('warn');
  }
  return;
 }
 if(e.phase==='wind'){
  if(ring&&boss&&e.left<e.span-20&&d<60&&d>8&&near(Math.atan2(p.y-e.y,p.x-e.x),e.gap)<.5){
   openBoss(e);note(c,'Ты снял подвес с линии · лапой!',108);return;
  }
  if(--e.left<=0)enter(e,'strike',attack);
  return;
 }
 if(e.phase==='strike'){
  if(ring){
   const r=waveRadius(1-e.left/e.span);
   if(Math.abs(d-r)<RING_HALF&&near(Math.atan2(p.y-e.y,p.x-e.x),e.gap)>GAP)contact(c,k,e);
  }else {
   if(!boss){const from={x:e.x,y:e.y};walk(k,e,e.vx*DASH_STEP,e.vy*DASH_STEP);
    if(chargeClash(c,k,e,from))return;
    if(dist(p,e)<BODY)contact(c,k,e);}
   else{const rx=p.x-e.x,ry=p.y-e.y,along=rx*e.vx+ry*e.vy,side=Math.abs(rx*e.vy-ry*e.vx);
    if(along>=-5&&along<=86&&side<13)contact(c,k,e);}
  }
  if((e.phase as Phase)!=='strike')return; // Contact can open the shell or stun this enemy.
  if(--e.left<=0){
   if(boss&&!ring&&e.stage===0){openBoss(e);}
   else if(boss){e.chain=e.stage===2&&!ring;enter(e,'rest',62);}
   else enter(e,'rest',rest);
  }
  return;
 }
 if(--e.left<=0)enter(e,'walk',0);
}
export function stepCombat(c:Combat,k:CombatContext){
 let encounter=k.encounter&&Object.hasOwn(GROUPS,k.encounter)?k.encounter:null;
 if(!encounter&&!k.riding&&!k.deepWater){
  const was=nestAt(c.encounter);if(was&&dist(was,k.player)<182)encounter=was.id;
  else for(const n of NESTS)if(!c.rested.has(n.id)&&dist(n,k.player)<142){encounter=n.id;break;}
 }
 if(k.riding)encounter=null;
 if(encounter!==c.encounter)begin(c,k,encounter);
 const m=Math.max(0,Math.min(3,Math.floor(k.milestones||0)));
 if(m!==c.milestones)c.milestones=m;
 if(c.learned.length>m)c.learned=c.learned.slice(0,m);
 // Caller supplies edges; accumulating these also supports a render frame shorter than one physics tick.
 if(k.roll&&!k.riding)c.pending.add('roll');if(k.attack&&!k.riding)c.pending.add('paw');if(k.pulse&&!k.riding)c.pending.add('pulse');
 c.carry+=Math.max(0,Math.min(.1,k.dt||0))*120;
 const n=Math.floor(c.carry+1e-8);c.carry=Math.max(0,c.carry-n);
 for(let i=0;i<n;i++){
  c.ticks++;for(const f of c.fx)f.age++;if(c.fx.length)c.fx=c.fx.filter(f=>f.age<42);
  tickPlayer(c,k);
  for(const e of c.enemies){tickEnemy(c,k,e);if(c.hp<=0)break;}
  if(c.hp<=0){c.deaths++;begin(c,k,null);k.respawn();c.carry=0;return;}
  if(c.encounter&&!c.cleared&&c.enemies.every(e=>e.hp===0)){
   c.cleared=true;if(nestAt(c.encounter))c.rested.add(c.encounter);note(c,c.encounter==='keeper'?'Сторож отпустил затвор · открой его сам':'Проход свободен',200);k.sound?.('clear');
  }
 }
}
type Paint=CanvasRenderingContext2D;
const path=(g:Paint,p:number[],close=false)=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);if(close)g.closePath()};
function line(g:Paint,color:string,w:number,...points:number[]){path(g,points);g.strokeStyle=color;g.lineWidth=w;g.stroke()}
function plate(g:Paint,color:string,...points:number[]){path(g,points,true);g.fillStyle=color;g.fill();g.strokeStyle=INK;g.lineWidth=1.5;g.stroke()}
function oval(g:Paint,x:number,y:number,rx:number,ry:number,color:string){g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=color;g.fill()}
function arc(g:Paint,x:number,y:number,r:number,a:number,b:number,color:string,w:number){g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=color;g.lineWidth=w;g.stroke()}
function danger(g:Paint,e:Enemy){
 if(e.phase!=='wind'&&e.phase!=='strike')return;
 const active=e.phase==='strike',t=1-e.left/e.span;
 g.save();g.translate(e.x,e.y);
 if(e.pattern==='ring'){
  const r=waveRadius(active?t:1-1/ROSTER[e.kind][3]);
  // Outer rim and both sides of the gap preview the swept band, not just its centre.
  g.lineCap='butt';arc(g,0,0,r,e.gap+GAP,e.gap+TAU-GAP,active?'rgba(234,167,90,.32)':'rgba(36,46,54,.24)',RING_HALF*2);g.lineCap='round';
  g.setLineDash(active?[]:[4,4]);
  for(const [color,w] of [[INK,5], [active?LIGHT:'#f2ad50',2.2]] as const)arc(g,0,0,r,e.gap+GAP,e.gap+TAU-GAP,color,w);
  g.setLineDash([]);g.rotate(e.gap);
  if(!active)for(const sg of [-1,1]){g.save();g.rotate(sg*GAP);line(g,'#d9f9e5',1.2,15,0,r+RING_HALF,0);g.restore();}
  for(const s of [-1,1])line(g,'#d9f9e5',1.8,14,0,29,s*10,26,s*4);
  if(!active)arc(g,0,0,19,-Math.PI/2,-Math.PI/2+t*TAU,'#edc167',2.4);
 }else{
  g.rotate(Math.atan2(e.vy,e.vx));const boss=e.kind==='warden';
  const len=boss?86:DASH_STEP*(active?e.left:ROSTER[e.kind][3]),w=boss?13:BODY,x0=boss?-5:0;
  if(boss){
   g.fillStyle=active?'rgba(246,173,79,.48)':'rgba(36,46,54,.36)';g.fillRect(x0,-w,len-x0,w*2);
  }else{
   // A moving body sweeps a capsule. Keep its far end anchored as the enemy runs:
   // painting a fixed rectangle at the advancing enemy used to predict a second, phantom charge.
   g.lineCap='round';line(g,active?'rgba(246,173,79,.38)':'rgba(36,46,54,.32)',w*2,0,0,len,0);
  }
  g.setLineDash(active?[]:[5,4]);const rim=active?LIGHT:'#f7c168';
  for(const s of [-1,1])line(g,rim,1.7,x0,s*w,len,s*w);
  if(!boss){arc(g,0,0,w,Math.PI/2,Math.PI*1.5,rim,1.7);arc(g,len,0,w,-Math.PI/2,Math.PI/2,rim,1.7);}
  else line(g,rim,1.7,len,-w,len,w);
  g.setLineDash([]);if(len>10)for(const n of [len*.45,len*.73])line(g,LIGHT,1.3,n-3,-3,n+1,0,n-3,3);
  if(!active)line(g,'#ffb34e',2.4,x0,w+3,x0+(len-x0)*t,w+3);
 }
 g.restore();
}
function crust(g:Paint,e:Enemy,w:number,t:number){
 const blue=e.kind==='blueCrab', top=blue?'#8f92dc':'#f18a60', rim=blue?'#4c507c':'#954c48', trim=blue?'#d7e9ff':'#ffe6ad';
 const lift=e.phase==='wind'?4+w*3:e.phase==='stun'?-2:0;
 for(const s of [-1,1]){
  for(let i=0;i<3;i++){const a=s*(8+i),b=s*(13+i*2),kick=e.phase==='walk'?Math.sin(t+i*1.9+s)*1.6:0;
   line(g,INK,2.8,a,-4+i*2,b,-5+i*2,b+s*2,1+i*.7+kick);line(g,rim,1.4,a,-5+i*2,b,-6+i*2,b+s*2,i*.7+kick);}
  g.save();g.translate(s*12,-8-lift);g.scale(s,1);
  line(g,INK,4,-5,4,0,0,3,-2);plate(g,rim,-1,2,-1,-3,3,-8,5,-4,4,-1,7,-4,8,-6,9,-2,7,2,2,4);
  line(g,top,1.5,0,-1,3,-5);g.restore();
 }
 oval(g,0,-4,11,6,INK);oval(g,0,-6,10,6,rim);oval(g,-1,-7,8,4,top);
 for(const s of [-1,1]){
  line(g,INK,2.8,s*4,-8,s*5,-13);
  oval(g,s*5,-13,2.5,2.6,trim);oval(g,s*5+.4,-12,1.2,1.3,INK);
 }
 if(blue){plate(g,'#fac264',-3,-10,0,-13,3,-10,0,-8);}
}
function keeper(g:Paint,e:Enemy,w:number){
 const open=e.phase==='open',spread=open?7:0;
 for(const s of [-1,1]){
  line(g,INK,5,s*7,-6,s*14,-2,s*16,2);line(g,'#a7735f',2,s*7,-7,s*14,-3,s*16,1);
  line(g,INK,3,s*10,-13,s*18,-9,s*22,-12);
 }
 plate(g,'#52695f',-13,-20,-9,-31,9,-31,15,-18,11,-4,-10,-4);
 const bright=open?LIGHT:'#bd8657';
 oval(g,0,-18,9,10,'#233c3d');oval(g,0,-18,6.6,7.8,bright);oval(g,0,-18,2.3,4,open?'#fff':INK);
 for(const s of [-1,1]){
  g.save();g.translate(s*spread,-(open?2:0));g.scale(s,1);
  plate(g,'#648377',2,-31,10,-33,17,-23,14,-11,11,-4,2,-3,4,-14,2,-18);
  line(g,'#dad0a4',1.6,5,-29,10,-29,14,-23,12,-18);
  line(g,'#2c5350',2,5,-9,10,-12,14,-19);
  oval(g,10,-24,1.7,1.8,'#e1ba7d');oval(g,7,-8,1.4,1.4,'#e1ba7d');
  g.restore();
 }
 line(g,INK,2,0,-31,0,-38);plate(g,'#dd9267',0,-39,8,-37,0,-33);
 for(let i=0;i<3;i++)oval(g,-5+i*5,-1,1.5,1.5,i<=e.stage?'#ffde87':'#49635b');
 if(open){g.setLineDash([2,4]);arc(g,0,-18,14+w,0,TAU,'#eef5c5',1.3);g.setLineDash([]);}
}
function automaton(g:Paint,e:Enemy,w:number,t:number){
 const s=e.vx<-.1?-1:1,step=e.phase==='walk'?Math.sin(t)*2:0;
 g.save();g.scale(s,1);
 for(const f of [-1,1]){
  line(g,INK,3.8,f*4,-8,f*(6+step),-3,f*(8-step),0);
  line(g,'#bf9370',1.6,f*4,-8,f*(6+step),-4,f*(8-step),-1);
 }
 if(e.kind==='bulwark'){
  const ajar=e.phase==='rest'||e.phase==='stun';
  plate(g,'#719791',-8,-20,-1,-26,7,-22,9,-9,2,-5,-6,-7);
  plate(g,ajar?'#c5aa7a':'#708b84',ajar?9:0,-24,12,-28,18,-17,13,-5,ajar?10:-1,-7,3,-16);
  line(g,'#e0c58f',1.8,8,-23,13,-18,11,-11);oval(g,-4,-16,2,2.5,LIGHT);
 }else if(e.kind==='weaver'){
  plate(g,'#568789',-7,-11,-7,-18,-2,-26,4,-25,8,-18,8,-12,12,-10,12,-7,-12,-7);
  line(g,'#b3daca',1.4,-5,-18,-2,-23,3,-23);line(g,BIG,2.2,-11,-9,11,-9);oval(g,0,-5,2.6,3.3,'#e5af77');
  line(g,INK,2,0,-26,0,-29);oval(g,0,-30,1.8,2,BIG);
  if(e.phase==='wind')for(const s of [-1,1]){line(g,BIG,1.3,s*13,-21,s*(15+w*2),-17,s*13,-13);}
 }else{
  plate(g,'#ba8a69',-8,-12,-3,-23,4,-25,9,-19,8,-12,4,-7,-4,-8);
  plate(g,'#ddba89',-6,-15,-2,-22,3,-23,2,-18,-3,-14);line(g,'#3f635f',2,2,-17,8,-18);oval(g,6,-18,1.4,1.4,LIGHT);
  line(g,INK,2,-3,-23,-7,-28);line(g,'#db9473',1.5,-4,-24,-8,-28);
 }
 g.restore();
}
export function drawCombat(g:Paint,c:Combat,view:{left:number;top:number;right:number;bottom:number;time:number},world?:unknown){
 g.save();g.lineCap='round';g.lineJoin='round';
 const visible=(p:XY)=>p.x+95>view.left&&p.x-95<view.right&&p.y+95>view.top&&p.y-95<view.bottom;
 for(const nest of NESTS)if(visible(nest)){
  g.save();g.translate(nest.x,nest.y);g.globalAlpha=.77;
  for(let i=0;i<8;i++){const a=i*2.39,b=15+i*2.7;
   oval(g,Math.cos(a)*b,Math.sin(a)*b*.67,3+i%3,1.8+i%2,'#746a57');
   line(g,'#e3ce94',1,Math.cos(a)*b-2,Math.sin(a)*b*.67-1,Math.cos(a)*b+2,Math.sin(a)*b*.67-1.6);}
  if(nest.id==='mangroveChime'){line(g,INK,2,-14,0,-12,-18,0,-23,8,-20);for(let n=0;n<3;n++){const x=-5+n*5,y=-14+Math.sin(view.time*1.6+n)*1.3;line(g,'#ad987c',1,x,-21,x,y);oval(g,x,y,2,2.4,'#dac8a3');}}
  g.restore();
 }
 for(const e of c.enemies)if(e.hp>0&&visible(e))danger(g,e);
 for(const e of [...c.enemies].sort((a,b)=>a.y-b.y||a.id-b.id)){
  if(!e.hp||!visible(e))continue;
  const boss=e.kind==='warden',w=(1+Math.sin(c.ticks/12+e.id))*.5,t=e.steps*.38;
  g.save();g.translate(e.x,e.y);oval(g,0,1,boss?25:12,boss?11:5,'rgba(24,44,52,.28)');
  if(boss){
   // The actor is painted on a DOM layer above the world. The gate's basal feet and
   // elevated dial must stay legible even when the player stands right on top of it.
   for(let j=0;j<4;j++){const a=j*Math.PI/2+.18;
    arc(g,0,0,24,a,a+.85,INK,2.4);arc(g,0,0,24,a+.03,a+.8,e.phase==='open'?LIGHT:'#c7ba8a',1);}
   g.scale(1.34,1.34);
  }
  g.scale(1,1/.72);if(e.flash)g.translate(Math.sin(e.flash*.7)*1.3,-1-w*2);
  if(e.kind==='crab'||e.kind==='blueCrab')crust(g,e,w,t);else if(boss)keeper(g,e,w);else automaton(g,e,w,t);
  if(e.hp<e.max||boss){
   const y=boss?-54:-30,width=boss?48:17;
   if(boss){
    const tag='СТОРОЖ  '+['I','II','III'][e.stage];g.textAlign='center';g.font='bold 6.7px sans-serif';g.lineJoin='round';
    g.lineWidth=2.1;g.strokeStyle=INK;g.strokeText(tag,0,y-3.5);g.fillStyle=LIGHT;g.fillText(tag,0,y-3.5);
   }
   g.fillStyle=INK;g.fillRect(-width/2-1,y-1,width+2,4);
   g.fillStyle=boss?'#fac581':'#a8d7ba';g.fillRect(-width/2,y,width*e.hp/e.max,2);
   if(boss)for(const s of [-1,1]){g.fillStyle=INK;g.fillRect(s*width/6,y,1,2);}
  }
  g.restore();
 }
 for(const f of c.fx){
  if(!visible(f))continue;
  const t=f.age/42,r=f.size*(.18+t*.82);
  g.save();g.translate(f.x,f.y);g.globalAlpha=Math.max(0,1-t);
  if(f.kind==='pulse'){
   for(let j=0;j<2;j++)arc(g,0,0,Math.max(1,r-j*9),0,TAU,j?'#98cdc0':LIGHT,2.5-j);
  }else if(f.kind==='paw'){
   const a=f.angle;arc(g,0,-4,f.size*.9,a-.84+t*.5,a+.84,INK,4);
   arc(g,0,-4,f.size*.9,a-.84+t*.5,a+.84,LIGHT,2.4);
   arc(g,0,-4,f.size*.67,a-.65+t*.5,a+.6,'#efca8f',1.5);
  }else if(f.kind==='counter'){
   // An open diamond reads without sound or colour; no extra HUD or full-screen flash.
   const z=4+6*t;for(const sign of [-1,1])line(g,LIGHT,2.4,sign*(z+4),-14-z,sign*(z+10),-14,sign*(z+4),-14+z);
  }else if(f.kind==='dust')oval(g,0,0,r,3.5*(1-t),'#ebd4a9');
  else {
   const n=f.kind==='damage'?8:6;
   for(let i=0;i<n;i++){const a=i*TAU/n+f.angle,p=r*(.6+(i%3)*.2);
    line(g,f.kind==='damage'?'#ff8b7b':i%2?LIGHT:'#e8b778',2,Math.cos(a)*p,-5+Math.sin(a)*p*.8,Math.cos(a)*(p+4),-5+Math.sin(a)*(p+4)*.8);}
  }
  g.restore();
 }
 g.restore();
}
