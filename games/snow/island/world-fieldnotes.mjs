// Small observations that ask you to *do* something in a district. Optional; no XP grind.
// Per-session ephemeral states; only completed observations enter the account's existing journal.
import {discoveries,unlocked} from './world-geo.mjs';
const water='●', hollow='○';
export const fieldSites={
 door:[[-20,5,'Нижняя зарубка'],[30,-8,'Верхняя зарубка']],
 bench:[[-31,12,'06'],[0,12,'12'],[32,12,'03']],
 rungs:[[38,5,'Противовес'],[-25,-8,'Защёлка']],
 wheel:[[-22,10,'Малое колесо'],[20,-5,'Большое колесо']],
 cairn:[[-37,9,'Низкий камень'],[3,-13,'Средний камень'],[41,7,'Высокий камень']],
 shadows:[[-30,9,'Запад'],[0,-8,'Север'],[34,8,'Восток']],
 waves:[[8,8,'Каменная чаша']],
 thread:[[-30,8,'Стопор каната'],[28,-8,'Ворот']],
 rookery:[[-14,11,'Тихая щель в плетне']],
 ticket:[[-26,10,'Половина билета'],[28,-5,'Датировщик']]
};
const intro={
 door:'От дома остался косяк. На нижней зарубке соль, на верхней — карандаш. Сравни обе отметины.',
 bench:'Ива пронумеровала доски прежними адресами. Простучи историю прилива по порядку: 03, 06, 12.',
 rungs:'Корни зажали нижнюю лестницу. Сначала обойди её справа и выбей противовес, затем открой защёлку слева.',
 wheel:'Часы идут от течения. Медный штифт удерживает стрелку: поверни малое колесо, затем поймай метку большого.',
 cairn:'У трёх камней разный гул. Ударь по низкому, высокому, затем среднему: так переговариваются смотрители.',
 shadows:'Три тени — три прохода. В тетради дежурного: «Когда полоса у среднего камня, отсюда видны ворота».',
 waves:'Положи ладонь на тёплый камень. Первые шесть волн набирают воду; седьмая звенит. В этот момент нажми действие.',
 thread:'Поплавки стянуло к берегу. Освободи стопор слева, затем пройди к вороту справа: канат развернёт понтоны поперёк заводи.',
 rookery:'За плетнём белые цапли. Встань у щели и замри, пока три птицы не сядут. Потом зарисуй их в журнал.',
 ticket:'Кто-то оторвал от билета угол с датой. Подбери уголок у стойки и вложи в старый датировщик.'
};
const sequence={door:[0,1],bench:[2,0,1],rungs:[0,1],wheel:[0,1],cairn:[0,2,1],shadows:[1],waves:[0],thread:[0,1],rookery:[0],ticket:[0,1]};
const weak=new WeakMap();
const tracker=s=>{let t=weak.get(s);if(!t){t={};weak.set(s,t);}return t;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const nearSite=(s,r)=>discoveries.find(d=>!s.notes?.has(d.id)&&unlocked(d.gate,s)&&dist(s.player,d)<=r);
function section(d,k){const v=fieldSites[d.id][k];return {x:d.x+v[0],y:d.y+v[1],label:v[2]};}
function phase(t,elapsed){if(t==='waves')return Math.floor(elapsed/.67)%7;
 if(t==='shadows')return Math.floor(elapsed/1.35)%3;
 if(t==='wheel')return Math.floor(elapsed/.48)%4;return 0;}
function beatHint(d,idx,elapsed){
 const ph=phase(d.id,elapsed);
 if(d.id==='waves')return 'Прибой: '+Array.from({length:7},(_,i)=>i<=ph?water:hollow).join('')+(ph===6?' · Сейчас!':'');
 if(d.id==='wheel'&&idx===1)return 'Стрелка: '+['←','↑ · метка','→','↓'][ph];
 if(d.id==='shadows')return 'Тень: '+['западная','средняя · метка','восточная'][ph];
 return '';
}
// Observation is spatial, not a timed button press: the three birds stay until
// the observer moves again. Remember quiet time only while inside the blind.
const waitAtBlind=3.0;
export function nestingCount(s){
 if(s?.notes?.has('rookery'))return 3;
 const b=s&&weak.get(s)?.rookery;return b?.stillAt==null?0:Math.min(3,Math.max(0,Math.floor(((s.time??0)-b.stillAt)*3/waitAtBlind)));
}
function quietHint(s){const n=nestingCount(s);return n===3?'Три цапли · зарисовать':'Не двигайся · цапли: '+n+'/3';}
export const FIELD_NOTE_COUNT=discoveries.length;
export function fieldNoteEntries(notes){return discoveries.filter(d=>notes?.has(d.id)).map(({title,text})=>({title,text}));}
export function fieldNoteHint(s){const d=nearSite(s,110);if(!d)return '';
 const b=tracker(s)[d.id];if(!b)return d.title+' · осмотреть';
 const p=section(d,sequence[d.id][b.idx]),rit=beatHint(d,b.idx,(s.time??0)-b.start);
 return d.title+' · '+(d.id==='rookery'&&dist(s.player,p)<=21?quietHint(s):p.label)+(rit?' · '+rit:'');
}
export function fieldVisual(s,d){const t=weak.get(s)?.[d.id];if(!t)return null;
 const n=sequence[d.id][t.idx];return {points:fieldSites[d.id].map((_,i)=>section(d,i)),active:n,hint:d.id==='rookery'&&dist(s.player,section(d,n))<=21?quietHint(s):beatHint(d,t.idx,(s.time??0)-t.start)};}
export function stepFieldNotes(s,ctx,pressed){
 const blind=weak.get(s)?.rookery;
 if(blind){
  if(Math.hypot(s.player.x-blind.x,s.player.y-blind.y)>21||s.moving||s.buggy?.riding||s.hud?.autoRide)blind.stillAt=null;
  else if(blind.stillAt==null)blind.stillAt=s.time??0;
 }
 if(!pressed||s.buggy?.riding||s.hud?.autoRide)return;
 const d=nearSite(s,100);if(!d)return;
 const tracked=tracker(s),time=s.time??0;let tr=tracked[d.id];
 if(!tr){if(dist(s.player,d)>62)return;tracked[d.id]={idx:0,start:time};
 if(d.id==='rookery')Object.assign(tracked[d.id],section(d,0),{stillAt:null});
 s.say(intro[d.id]);return;}
 const goal=sequence[d.id][tr.idx],p=section(d,goal),ph=phase(d.id,Math.max(0,time-tr.start));
 if(dist(s.player,p)>21){s.say('Ищи рядом: '+p.label+'.');return;}
 if(d.id==='rookery'&&nestingCount(s)<3){s.say(quietHint(s));return;}
 if((d.id==='wheel'&&tr.idx===1&&ph!==1)||(d.id==='waves'&&ph!==6)||(d.id==='shadows'&&ph!==1)){
 s.say(d.id==='waves'?'Пока тихо. Смотри, как заполняются семь колец.':'Ещё не совпало. Следи за меткой.');return;}
 tr.idx++;
 if(tr.idx>=sequence[d.id].length){
 delete tracked[d.id];s.notes.add(d.id);s.say(d.title+' · '+d.text);s.save();ctx?.sound?.('note');
 }else{
 const next=section(d,sequence[d.id][tr.idx]);s.say((d.id==='bench'?'Доска отозвалась. ':d.id==='rungs'?'Противовес опустился. ':d.id==='thread'?'Канат пошёл! ':'Есть. ')+'Теперь: '+next.label+'.');ctx?.sound?.('step');
 }
}
