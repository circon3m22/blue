import {pumps,cleats,towSigns,sortingPost,service,rangePegs,sluice,freight,racks,freightPoint,rackWeight,pilotCharts,pilotPads,soundChannel} from './mission-machines.ts';
/** «Последний четверг»: pure fixed-step story model. World coordinates, seconds.
 * Each transition below has a physical precondition, not just a dialogue trigger.
 * Dynamic props are reconstructed from a stable story beat when continuing. */
export type Point={x:number,y:number};
type Dock='float_market'|'salt_steps';
const pt=(x:number,y:number)=>({x,y});
const A={
 land:pt(760,3850), iva:pt(1410,3290), inlet:pt(1540,3060), moor:pt(2180,3050),
 lock:pt(2790,2280), lockA:pt(2880,2280),lockB:pt(3110,2280),lockEnd:pt(3210,2280),
 ridge:pt(3500,1370), goal:pt(3950,1210), run:pt(4550,1040),
 cargo:pt(4590,1110),bridge:pt(4900,1880),far:pt(4975,2020),shoal:pt(5250,2600),
 wind:pt(5290,3300),keeper:pt(5470,3500),dark:pt(5380,4010),
 market:pt(5480,3970),steps:pt(5080,4050),isle:pt(5485,3880),rock:pt(5120,3950)
};
type MP=keyof typeof A;
const beat=(chapter:string,title:string,obj:string,anchor:MP,label:string,prompt='Осмотреть')=>({chapter,title,obj,anchor,label,prompt});
const drift=(obj:string,at:MP,label:string,prompt:string)=>beat('drift_office','Касса уплыла',obj,at,label,prompt);
const dry=(obj:string,at:MP,label:string,prompt:string)=>beat('dry_channel','Сухой фарватер',obj,at,label,prompt);
const sled=(obj:string,at:MP,label:string,prompt:string)=>beat('lighthouse_sled','Маяк едет лёжа',obj,at,label,prompt);
const lights=(obj:string,at:MP,label:string,prompt:string)=>beat('lights_out','Гаси большой',obj,at,label,prompt);
const ticket=(obj:string,at:MP,label:string,prompt:string)=>beat('return_ticket','Первый обратный',obj,at,label,prompt);
const B={
 land:beat('arrival','Никакой это не день недели','Прочитай расписание у шлюпки.','land','Расписание','Прочитать расписание'),
 meet:beat('arrival','Никакой это не день недели','Найди Иву у красного навеса на плавучем рынке.','iva','Ива','Окликнуть Иву'),
 board:drift('От рыночной площади спустись к входу в протоку. Вода уже тащит кассу.','inlet','Полосатый поплавок','Прыгнуть на кассу'),
 raft:drift('Держись верхнего или нижнего края кассы: её понесёт под твоим весом. Проходи между красными вехами.','moor','Окно между вехами','Взяться за стропу'),
 moor:drift('Прижми кассу к жёлтой балке и набрось стропу.','moor','Жёлтая балка','Набросить стропу'),
 balance:drift('Уравновесь баржу: на каждом борту должно быть по 3 деления. Левый груз сойдёт первым.','moor','Спасённый груз','Взять груз'),
 reachLock:dry('По корням иди к двум воротам Шлюза. Настил на востоке ведёт внутрь.','lock','Порог Шлюза','Войти в Шлюз'),
 gateA:dry('Когда белая стрелка войдёт в зелёную дугу, ударь резонатором у первого створа.','lockA','Нижняя створка','Дать импульс'),
 measure:dry('Шлюз питает сад Ивы. Маховиком наполни верхний бак (4 деления), каналом перелей в нижний (3), стоком опустоши нижний. Оставь ровно 2 сверху — тогда шлюз даст ход, а сад не затопит.','lockB','Два мерных бака','Повернуть вентиль'),
 gateB:dry('Дойди до второго колокола и поймай другое окно. Высокая обходная доска проходит севернее ходока.','lockB','Верхняя створка','Дать импульс'),
 lockExit:dry('Пройди сквозь открытые ворота к лестнице на хребет.','lockEnd','Выход из Шлюза','Выйти на хребет'),
 photo:dry('На хребте приложи старую открытку к перилам смотровой.','ridge','Открытка','Поднять открытку'),
 align:dry('Пройди вдоль перил. Найди зарубку, где башня и арка на открытке накладываются на настоящие.','ridge','Смотровые перила','Совместить силуэты'),
 goal:dry('Спустись на старый фарватер: что теперь стоит там, где шёл паром?','goal','Старый фарватер','Осмотреть ворота'),
 prove:dry('Проверь старое русло: найди причальную тумбу у ворот и зарубку паводка на дальней стенке. Вместе они покажут, что дело не в отливе.','goal','Следы воды','Сравнить отметки'),
 speakRun:dry('Поднимись к Руну у башни. Он видит, где изменилась линия берега.','run','Рун','Показать открытку'),
 hitch:sled('Прицепи запасной фонарь на нижней площадке. Ива оставила ручную упряжь и багги.','cargo','Запасной фонарь','Зацепить полозья'),
 tow:sled('Вези фонарь к низкому мосту по косе или серпантину. На поворотах не отрывайся от груза.','bridge','Низкий мост','Снять с полозьев'),
 float:sled('Фонарь не проходит стоя. Веди поплавок между тремя белыми метками под пролётом.','far','Белая метка','Подтянуть груз'),
 switchyard:sled('Сборщики тянут белые грузы к старому складу. У таблички дай импульс и переведи стрелку к пристани, либо останови сборщиков лапой.','far','Переводная стрелка','Перевести стрелку'),
 rehook:sled('Ловчие идут к белой полосе. Зацепи фонарь у второй стойки.','far','Вторая стойка','Зацепить фонарь'),
 unload:sled('Довези груз до сухого кармана Отмели. При шатающемся тросе остановись.','shoal','Карман Отмели','Поставить фонарь'),
 service:sled('Проверь оптику и подвес фонаря на верстаке. От выбранной дороги зависит, что придётся поправить.','shoal','Верстак Ивы','Проверить фонарь'),
 wind:lights('Осмотри местный рукав. По ветру выбери площадку, где служебная лента будет видна капитану.','wind','Сигнальная рама','Осмотреть рукав'),
 mount:lights('Примерь ленту к одной из двух стоек. Рукав вытянут вниз по карте: там ткань развернётся за перилами.','wind','Две стойки','Закрепить ленту'),
 sight:lights('Ада подняла белый треугольник. Вид с трёх стоек разный: найди, где треугольник прямо между красной и чёрной вехами. Оттуда передай пробный сигнал.','wind','Линия зрения капитана','Передать пробный сигнал'),
 hut:lights('Дойди до будки старого створа. Сторож не отдаёт задвижку.','keeper','Сигнальная будка','Войти в будку'),
 boss:lights('Освободи створку. Пережди световой проход, сбей подвес резонатором и бей лапой, когда сторож открыт.','keeper','Сторож','Открыть задвижку'),
 shutter:lights('Открой задвижку и вывесь ленту: Рун ждёт сигнала.','keeper','Задвижка','Дать знак Руну'),
 choose:lights('Обе пристани безопасны. Отнеси фонарь к барже (восток) или ступеням (запад). До установки можно передумать.','dark','Две пристани','Взяться за тележку'),
 barge:lights('Перейди три секции баржи. Набегающую волну пережди у середины настила.','market','Рыночная баржа','Установить фонарь'),
 roofs:lights('Передай тележку Иве через два уступа. Можно идти по крышам или по лестнице.','steps','Каменные ступени','Поднять тележку'),
 kindle:lights('Обозначь новый створ: подними ленту рядом с фонарём. Ада войдёт по его свету.','dark','Фонарь','Зажечь фонарь'),
 pilot:ticket('Проведи паром по карте глубин: забери пассажира у его буя и доведи до причала.','dark','Лоцманский стол','Передать курс'),
 ramp:ticket('Капитан уже видит причал. Подойди к трапу и опусти его для пассажиров.','dark','Паром «Четверг»','Опустить трап'),
 punch:ticket('Ива сохранила сухую ленту. Забери у неё первый обратный билет.','dark','Билетная касса','Получить обратный'),
 free:beat('free_roam','Последний четверг','Корда твоя. Позвони у причала или в бухте, чтобы проехать на пароме.','dark','Паром «Четверг»','Позвонить в колокол')
};
export type Stage=keyof typeof B;
export type MissionState={schema:1,stage:Stage,branch:Dock|null,journal:string,clock:number,gate:number,edge:number,rail:number,load:Point,haul:boolean,ferryHome:boolean,ride:number,summon:number,raftY:number,raftX:number,strain:number,secured:boolean,route:'coast'|'ridge'|null,upper:number,lower:number,first:'mail'|'bread'|null,slots:number[],carrying:number,cell:number,picked:boolean};
const keys=Object.keys(B) as Stage[];
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const inRange=(a:Point,b:Point,r=57)=>dist(a,b)<=r;
const isDock=(v:unknown):v is Dock=>v==='float_market'||v==='salt_steps';
const branchPoint=(m:MissionState)=>m.branch==='salt_steps'?A.steps:A.market;
const validSlots=(v:unknown):v is number[]=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=2);
const decks=(m:MissionState)=>m.slots.map((_,i)=>freightPoint(m.slots,i));
const wanted=(m:MissionState)=>m.first==='bread'?'H' as const:'P' as const;
const cargoName=(m:MissionState)=>m.first==='bread'?'пекарь':'почтальон';
const nearIndex=(arr:Point[],p:Point,r:number)=>{let ix=-1,dd=r;arr.forEach((v,i)=>{const a=dist(p,v);if(a<=dd){ix=i;dd=a;}});return ix;};
const gates=[{x:1695,y:3000},{x:1875,y:3128},{x:2040,y:3006}];
const marks=[pt(4906,1927),pt(4961,1952),pt(4947,1998)];
const planks=[pt(5504,3906),pt(5537,3939),A.market];
const roofs=[pt(5160,3966),pt(5089,4000),A.steps];
const windPosts=[pt(5262,3255),pt(5314,3342)];
const detents=[pt(3445,1370),A.ridge,pt(3555,1370)];
export function createMission(saved?:unknown):MissionState{
 const s=saved&&typeof saved==='object'?saved as Partial<MissionState>:{};
 let stage:Stage=keys.includes(s.stage as Stage)&&s.schema===1?s.stage!:'land';
 const branch=isDock(s.branch)?s.branch:null;
 if(['kindle','pilot','ramp','punch','free'].includes(stage)&&!branch)stage='choose';
 // Restart fragile moving sections at their visible entrance, never inside scenery.
 const restored=({raft:'board',gateA:'reachLock',measure:'reachLock',gateB:'reachLock',lockExit:'reachLock',boss:'hut',shutter:'hut'} as Partial<Record<Stage,Stage>>)[stage]??stage;
 const m:MissionState={schema:1,stage:restored,branch:['kindle','pilot','ramp','punch','free'].includes(restored)?branch:null,journal:typeof s.journal==='string'?s.journal.slice(0,320):'',clock:0,gate:0,edge:0,rail:0,load:{...A.cargo},haul:false,ferryHome:stage==='free'&&s.ferryHome===true,ride:0,summon:0,raftX:A.inlet.x,raftY:A.inlet.y,strain:0,secured:false,route:s.route==='coast'||s.route==='ridge'?s.route:null,upper:0,lower:0,first:s.first==='mail'||s.first==='bread'?s.first:null,slots:stage==='balance'&&validSlots(s.slots)?[...s.slots]:[0,0,0],carrying:-1,cell:0,picked:stage==='pilot'&&s.picked===true};
 if(stage==='pilot'&&branch&&Number.isInteger(s.cell)&&s.cell!>=0&&s.cell!<35&&pilotCharts[branch][Math.floor(s.cell!/7)][s.cell!%7]!=='#')m.cell=s.cell!;
 if(m.stage==='unload')m.load={...A.far};if(m.stage==='float')m.load={...A.bridge};return m;
}
export function missionSpawn(m:MissionState):Point{
 const k=m.stage;
 if(['kindle','pilot','ramp','punch','free'].includes(k))return {...(k==='free'&&m.ferryHome?A.land:branchPoint(m))};
 const a:Partial<Record<Stage,MP>>={meet:'land',board:'iva',raft:'inlet',reachLock:'moor',gateA:'lock',gateB:'lockA',lockExit:'lockB',photo:'lockEnd',goal:'ridge',speakRun:'goal',hitch:'run',tow:'cargo',float:'bridge',switchyard:'far',rehook:'far',unload:'far',service:'shoal',wind:'shoal',mount:'wind',sight:'wind',hut:'wind',boss:'keeper',shutter:'keeper',choose:'dark',barge:'isle',roofs:'rock'};
 return {...A[a[k]??B[k].anchor]};
}
export function missionSpeed(m:MissionState){return m.stage==='tow'||m.stage==='unload'?.78:m.stage==='raft'?.72:1;}
export function missionEpisode(m:MissionState){return ['raft','moor','gateA','measure','gateB','lockExit','boss','shutter'].includes(m.stage);}
export function missionMotion(m:MissionState,from:Point,to:Point):Point{
 const bound=(x:number,y:number,w:number,h:number)=>pt(clamp(to.x,x-w,x+w),clamp(to.y,y-h,y+h));
 if(m.stage==='raft')return bound(m.raftX,m.raftY,54,38);
 if(m.stage==='moor')return bound(A.moor.x-10,A.moor.y,80,74);
 if(['gateA','measure','gateB','lockExit'].includes(m.stage))return pt(clamp(to.x,2760,m.stage==='gateA'?2907:m.stage==='gateB'?3139:3240),clamp(to.y,2208,2352));
 if(m.stage==='boss'||m.stage==='shutter')return bound(A.keeper.x,A.keeper.y,160,112);
 if(m.ride>0)return from;
 return to;
}
export function missionView(m:MissionState, player?:Point){
 const k=m.stage,b=B[k];let aim:Point=A[b.anchor],label=b.label;
 let extras:{x:number,y:number,label:string}[]=[],objective=b.obj;
 if(k==='balance'){
  const lifted=m.carrying>=0,pts=lifted?racks:decks(m);extras=pts;aim=player?pts[nearIndex(pts,player,Infinity)]:pts[0];
  const l=rackWeight(m.slots,1),r=rackWeight(m.slots,2);
  objective=(lifted?'Несёшь: '+freight[m.carrying].label+'. Выбери борт.':'Разложи груз: почта весит 3, хлеб 2, дрожжи 1. Груз можно переложить.')+' Левый '+l+'/3 · правый '+r+'/3. Левый сойдёт первым.';
  label=lifted?'Положить груз':'Выбрать груз';
 }
 if(k==='pilot'){
  const pads=pilotPads(branchPoint(m));extras=pads;aim=branchPoint(m);label='Стол с картой глубин';
  const chart=pilotCharts[m.branch??'float_market'],gx=m.cell%7,gy=Math.floor(m.cell/7),mark=m.picked?'D':wanted(m);
  const ty=chart.findIndex(line=>line.includes(mark)),tx=chart[ty].indexOf(mark);
  const bearing=[tx!==gx?Math.abs(tx-gx)+(tx>gx?' вправо':' влево'):'',ty!==gy?Math.abs(ty-gy)+(ty>gy?' вниз':' вверх'):''].filter(Boolean).join(', ');
  objective=(m.picked?'На борту '+cargoName(m)+'. Цель: флаг ⚑':'У звезды ★ ждёт '+cargoName(m))+' ('+bearing+'). Встань на стрелку у стола и дай курс. Крест × означает мель.';
 }
 if(k==='measure'){extras=pumps;aim=player?extras.reduce((l,r)=>dist(l,player)<dist(r,player)?l:r):pumps[0];objective='Баки: '+m.upper+'/4 и '+m.lower+'/3. Оставь 2 деления в верхнем. Три вентиля: наполнить верхний • перелить в нижний • слить нижний.';label='Распределитель';}
 if(k==='prove'){extras=cleats.filter((_,i)=>!(m.gate&(1<<i)));aim=extras[0]??A.goal;if(extras.length===1){label=extras[0].label;objective='Одна улика найдена. Осталась '+label.toLowerCase()+': сравни её с уровнем новой косы.';}}
 if(k==='tow'&&!m.route){extras=towSigns;objective='Выбери дорогу для фонаря: по низкой косе короче, по сухому серпантину не намокнет линза. Оба пути выходят к низкому мосту.';}
 if(k==='switchyard'){aim=sortingPost;label='Стрелка склада';}
 if(k==='service'){aim=playerService(m);objective=m.route==='ridge'?'На камнях разболтался подвес. Встань у верстака, зафиксируй правый упор, когда риски совпадут, затем левый.':'Соль закрыла линзу. Качни воду на левой стороне верстака, протри линзу справа и проверь свет в центре.';}
 if(k==='sight'){extras=rangePegs;aim=A.wind;}
 
 if(k==='raft'){
  aim=gates[m.gate]??A.moor;
  objective=m.gate<3?'Просвет '+(m.gate+1)+'/3. Встань на '+(aim.y<m.raftY?'верхний':'нижний')+' край кассы, чтобы сдвинуть её к просвету. В середине она перестаёт поворачивать.':'Все три вехи позади. Держись в середине кассы до жёлтой балки.';
 }
 if(k==='align'){aim=A.ridge;extras=detents.map((p,i)=>({...p,label:'Зарубка '+(i+1)}));}
 if(k==='float'){aim=marks[m.gate]??A.far;objective='Белая метка '+(m.gate+1)+'/3. Проведи по ней сам поплавок: иди чуть дальше метки, чтобы трос подтянул фонарь.';}
 if(k==='mount'){aim=A.wind;extras=windPosts.map((p,i)=>({...p,label:i?'Южная стойка':'Северная стойка'}));}
 if(k==='choose'){aim=A.dark;extras=[{...A.isle,label:'Рыночная баржа'},{...A.rock,label:'Каменные ступени'}];}
 if(k==='barge'){aim=planks[m.gate]??A.market;objective=m.gate<2?'Секция '+(m.gate+1)+'/3. Перейди на отмеченную доску. Когда баржа выровняется, откроется следующая.':'Последняя секция. Закрепи фонарь или вернись к развилке.';}
 if(k==='roofs'){aim=roofs[m.gate]??A.steps;objective=m.gate<2?'Уступ '+(m.gate+1)+'/2. Встань у метки и передай тележку Иве. Подняться можно по лестнице или с крыши.':'Оба уступа пройдены. Закрепи фонарь у каменной пристани или вернись к развилке.';}
 if(['kindle','ramp','punch','free'].includes(k))aim=branchPoint(m);
 if(k==='ramp')aim=branchPoint(m);
 if(k==='punch')aim=pt(aim.x-22,aim.y+28);
 if(k==='free'){
  const home=m.ferryHome?A.land:branchPoint(m),other=m.ferryHome?branchPoint(m):A.land;
  aim=player&&dist(player,other)<dist(player,home)?other:home;
  extras=[{...other,label:'Другой причал'}];
 }
 const at=keys.indexOf(k),miles=Number(at>=keys.indexOf('reachLock'))+Number(at>=keys.indexOf('wind'))+Number(at>=keys.indexOf('ramp'));
 let prompt:string|undefined=b.prompt;
 if(k==='boss'||k==='raft'||k==='float'||k==='barge'&&m.gate<2||m.ride||m.summon)prompt=undefined;
 if(player){
  const at=(p:Point,r=57)=>inRange(player,p,r),any=(items:Point[],r:number)=>items.some(x=>at(x,r));
  const ok=k==='balance'?any(m.carrying<0?decks(m):racks,m.carrying<0?17:28):k==='pilot'?any(pilotPads(branchPoint(m)),21):k==='measure'?any(pumps,31):k==='mount'?any(windPosts,32):k==='sight'?any(rangePegs,23):k==='prove'?any(cleats,36):
   k==='choose'?at(A.isle,60)||at(A.rock,60)||at(A.market,45)||at(A.steps,45)||at(A.dark):
   k==='barge'||k==='roofs'?at(aim,k==='barge'?23:31)||at(A.dark,35):k==='punch'?at(branchPoint(m),80):
   at(aim,({land:112,gateA:65,gateB:65,align:115,tow:64,unload:64,switchyard:40,service:22,shutter:80,free:104} as Partial<Record<Stage,number>>)[k]??57);
  if(!ok)prompt=undefined;
  if(ok&&k==='balance'){const i=nearIndex(m.carrying<0?decks(m):racks,player,Infinity);prompt=m.carrying<0?'Взять: '+freight[i].label+' · '+freight[i].weight:'Положить: '+racks[i].label;}
  if(ok&&k==='pilot')prompt='Передать: '+pilotPads(branchPoint(m))[nearIndex(pilotPads(branchPoint(m)),player,Infinity)].label;
  if((k==='barge'||k==='roofs')&&at(A.dark,35))prompt='Осмотреть другую пристань';
  if(k==='free'&&!m.ride&&!m.summon&&at(pt(branchPoint(m).x-74,branchPoint(m).y-41),24))prompt='Поговорить с Ивой';
  if(k==='service'&&ok)prompt=m.route==='ridge'?'Зажать скобу':['Набрать пресную воду','Протереть линзу','Проверить огонь'][m.gate];
  if(k==='switchyard'&&ok)prompt=m.rail>m.clock?'Перевести стрелку':'Дай импульс · R';
 }
 return {title:b.title,chapter:b.chapter,objective,target:{...aim,label},extraTargets:extras,prompt,milestones:miles,branch:m.branch,oldLightOff:at>=keys.indexOf('choose'),journal:m.journal,done:k==='free',stops:m.gate,vehicleAllowed:!missionEpisode(m)&&!m.ride,autoRide:m.ride>0,encounter:k==='boss'?'keeper':k==='raft'?'drift_crab':k==='gateB'?'sluice_crab':k==='switchyard'?'bridge_crew':undefined};
}
export type MissionContext={player:Point,dt:number,time:number,dx:number,dy:number,interact:boolean,pulse:boolean,attack:boolean,roll:boolean,encounterCleared:boolean,choice?:Dock|null,say:(text:string)=>void,save:()=>void,warp:(x:number,y:number)=>void};
const speak=(m:MissionState,c:MissionContext,line:string)=>{m.journal=line;c.say(line);};
function go(m:MissionState,c:MissionContext,k:Stage,line:string,position?:Point){
 m.stage=k;m.gate=0;m.clock=0;m.edge=0;m.rail=0;m.strain=0;m.secured=false;
 if(position)c.warp(position.x,position.y);
 speak(m,c,line);c.save();
}
export function leaveMissionEpisode(m:MissionState,c:MissionContext){
 if(!missionEpisode(m))return false;
 if(m.stage==='raft'||m.stage==='moor')go(m,c,'board','Ива: «Пока держу стропу. Дашь знать, когда будешь готов».',A.inlet);
 else if(['gateA','measure','gateB','lockExit'].includes(m.stage))go(m,c,'reachLock','Обе створки вернулись в безопасное положение.',A.lock);
 else go(m,c,'hut','Дверь снова открыта снаружи. Рун остаётся на связи.',A.keeper);
 return true;
}
export function stepMission(m:MissionState,c:MissionContext){
 const dt=clamp(finite(c.dt)?c.dt:0,0,.1),p=c.player,near=(v:Point,r=57)=>inRange(p,v,r),e=c.interact;
 m.clock+=dt;
 switch(m.stage){
 case 'land':if(e&&near(A.land,112))go(m,c,'meet','На доске: «Четверг». Кнопик: «Но сегодня пятница». С рейда Ада ответила: «Это название. Баркас довезёт; большой паром ждёт света».');break;
 case 'meet':if(e&&near(A.iva))go(m,c,'board','Ива: «Смотри, настил пошёл! Не дверь лови. Прыгай на пустой угол». С билетной кассы разматывается длинная лента.');break;
 case 'board':if(e&&near(A.inlet)){m.raftX=A.inlet.x;m.raftY=A.inlet.y;go(m,c,'raft','Касса несётся вправо. Перейди на верхний край, чтобы попасть в верхний просвет. После него держись нижнего.',A.inlet);}break;
 case 'raft':{
  const rx=m.raftX,ry=m.raftY;const side=clamp((p.y-ry)/24,-1,1);
  m.raftY=clamp(ry+side*56*dt,2966,3150);
  const marker=gates[m.gate];
  const next=rx+dt*(marker?30:41);
  if(marker&&next>=marker.x-12&&Math.abs(m.raftY-marker.y)>36){
   m.raftX=marker.x-12;
   if(!m.secured){m.secured=true;speak(m,c,'Деревянный борт упёрся в корень. Переместись к просвету между красными вехами.');}
  }else{
   m.raftX=Math.min(A.moor.x,next);
   if(marker&&m.raftX>=marker.x){m.gate++;m.secured=false;speak(m,c,['Ива: «Вот так! Следующее окно внизу».','Теперь просвет выше по течению.','Ива ждёт у жёлтой балки.'][m.gate-1]);}
  }
  if(m.gate===3&&m.raftX>A.moor.x-94)m.raftY+=(A.moor.y-m.raftY)*Math.min(1,dt*1.1);
  c.warp(m.raftX+clamp(p.x-rx,-54,54),m.raftY+clamp(p.y-ry,-38,38));
  if(m.raftX>=A.moor.x)go(m,c,'moor','Ива ловит конец стропы. Подойди к жёлтой балке и закрепи свою сторону.',A.moor);
  break;}
 case 'moor':if(e&&near(A.moor)){go(m,c,'balance','Ива ловит стропу. На барже три сухих груза. «По три деления на борт, иначе опять накренится. Левый борт разгружаем первым».',A.moor);}break;
 case 'balance':if(e){
  if(m.carrying<0){
   const j=nearIndex(decks(m),p,17);if(j<0)break;
   m.carrying=j;speak(m,c,freight[j].label+' в лапах. Перенеси груз к левому или правому борту.');break;
  }
  const i=nearIndex(racks,p,28);if(i<0)break;
  const j=m.carrying;m.slots[j]=i+1;m.carrying=-1;
  if(rackWeight(m.slots,1)===3&&rackWeight(m.slots,2)===3){
   m.first=m.slots[0]===1?'mail':'bread';
   go(m,c,'reachLock',m.first==='mail'?'Баржа выровнялась. Первой пойдёт почта. Из сундука выпала открытка: на ней вместо травы вода. Ива отдаёт резонатор для шлюза.':'Баржа выровнялась. Первым пойдёт хлеб. Между банками была открытка: на ней вместо травы вода. Ива отдаёт резонатор для шлюза.');
  }else {speak(m,c,freight[j].label+' на борту. Баланс '+rackWeight(m.slots,1)+' : '+rackWeight(m.slots,2)+'. Любой груз можно взять снова.');c.save();}
 }break;
 case 'reachLock':if(e&&near(A.lock))go(m,c,'gateA','Латунный круг отсчитывает давление. Поймай светлую дугу: ворота отзовутся на резонатор.',A.lock);break;
 case 'gateA':case 'gateB':{
  const second=m.stage==='gateB',at=second?A.lockB:A.lockA;
  if((e||c.pulse)&&near(at,65)){
   if(gateOpen(m)){if(second)go(m,c,'lockExit','Второй затвор поднят. На востоке видна лестница.');else {m.upper=0;m.lower=0;go(m,c,'measure','Шлюзовщик оставил записку: «Два деления саду. Не сливайте всё на двор». Рядом три разных вентиля.');}}
   else speak(m,c,'Резонатор отозвался глухо: подожди, пока стрелка войдёт в светлую дугу.');
  }break;}
 case 'measure':{
  if(e){const j=pumps.findIndex(v=>near(v,31));if(j>=0){
    [m.upper,m.lower]=sluice(m.upper,m.lower,j);
    if(m.upper===2){go(m,c,'gateB','Два деления уходят к корням. На востоке зазвонил второй колокол.');}
    else speak(m,c,['Верхний бак полон.','Вода прошла, пока верхний бак не опустел или нижний не переполнился.','Нижний бак пуст.'][j]+' Сейчас '+m.upper+' сверху, '+m.lower+' снизу.');
  }}break;}
 case 'lockExit':if(near(A.lockEnd,34)||e&&near(A.lockEnd))go(m,c,'photo','На перилах хребта видны потёртые зарубки. Когда-то отсюда сняли фотографию на билете.',A.lockEnd);break;
 case 'photo':if(e&&near(A.ridge))go(m,c,'align','Держи билет перед собой. На нём арка касается верхнего края башни. Сдвинься по перилам, пока обе линии не сойдутся.');break;
 case 'align':if(e&&near(A.ridge,115)){if(near(detents[2],21))go(m,c,'goal','Силуэты совпали. На снимке под килем была вода. А сейчас ниже тропы стоят футбольные ворота.');else speak(m,c,'Скала и башня расходятся. Попробуй другую зарубку.');}break;
 case 'goal':if(e&&near(A.goal))go(m,c,'prove','Ива: «А если просто отлив?» В песке торчит старая швартовая тумба. Возле противоположной стенки есть отметка большой воды.');break;
 case 'prove':if(e){const j=cleats.findIndex(t=>near(t,36));if(j>=0){
  m.gate|=1<<j;const line=j===0?'У тумбы в песке раковины. Ржавая цепь уходит под футбольную площадку.':'Высокая зарубка ниже новой косы: даже полная вода не закроет футбольные ворота.';
  if(m.gate===3)go(m,c,'speakRun',line+' Ива: «Значит, и в прилив здесь не пройдёшь. Пойдём к Руну».');else speak(m,c,line);
 } }break;
 case 'speakRun':if(e&&near(A.run))go(m,c,'hitch','Рун: «Лампа исправна. Поэтому я её и погасил. Верхняя дежурная зажжётся сама. А внизу лежит отдельный запасной фонарь. Не этот гасить. Этот везти».');break;
 case 'hitch':if(e&&near(A.cargo)){m.load={...A.cargo};go(m,c,'tow','Ива: «Зацепи ремень. Коротко через косу, спокойнее по камню. Если закачает, остановись».');}break;
 case 'tow':case 'unload':{
  const bridge=m.stage==='tow',dest=bridge?A.bridge:A.shoal;
  if(bridge&&!m.route&&p.y>1440){m.route=p.x<4630?'ridge':'coast';speak(m,c,m.route==='ridge'?'Ива: «По камням линза доедет сухой. Слушай, не стучит ли скоба».':'Первый солёный всплеск попадает на линзу. Ива: «У нас на Отмели есть пресная вода».');c.save();}
  const d=dist(p,m.load), angle=Math.atan2(p.y-m.load.y,p.x-m.load.x);
  const travel=Math.min(Math.max(0,d-20),dt*Math.min(245,Math.max(28,(d-18)*4)));
  m.load.x+=Math.cos(angle)*travel;m.load.y+=Math.sin(angle)*travel;
  // A dropped/abandoned lamp always recovers at a known accessible milestone, including after reload.
  if(d>420){m.strain+=dt;if(m.strain>1.3){m.load={...(bridge?A.cargo:A.far)};c.warp(m.load.x,m.load.y);m.strain=0;speak(m,c,'Ремень выскользнул. Ива поймала груз у последней стойки.');}}else m.strain=0;
  if(e&&near(dest,64)){
   if(!inRange(m.load,dest,87))speak(m,c,'Фонарь ещё на повороте. Подтяни его и дай полозьям остановиться.');
   else if(bridge){m.load={...A.bridge};go(m,c,'float','Груз задевает балки. Отстегни полозья и проведи фонарь на поплавке через белые метки.',A.bridge);}
   else go(m,c,'service',m.route==='ridge'?'Подвес отвечает двойным стуком. Ива: «Вот что серпантин наделал. Отнеси скобу к верстаку».':'В стекле мутная белая соль. Ива: «Короткая дорога. Зато теперь линзу умывать».');
  }break;}
 case 'float':{
  const mark=marks[m.gate];
  const d=dist(p,m.load),v=Math.min(Math.max(0,d-10),dt*135);
  if(d>0){m.load.x+=(p.x-m.load.x)*v/d;m.load.y+=(p.y-m.load.y)*v/d;}
  if(mark&&inRange(m.load,mark,22)){m.gate++;if(m.gate===marks.length)go(m,c,'switchyard','Поплавок вышел из-под пролёта. Сборщики узнают старую белую полосу и тащат фонарь к закрытому складу. Укажи им другой путь.');}
  break;}
 case 'switchyard':{
  if(c.encounterCleared){go(m,c,'rehook','Сборщики отошли от поплавка. Теперь можно снова зацепить фонарь.');break;}
  if(near(sortingPost,68)&&c.pulse){m.rail=m.clock+5;speak(m,c,'Резонатор остановил сортировку. Поверни табличку, пока не вернулся гул.');}
  if(e&&near(sortingPost,40)){if(m.rail>m.clock)go(m,c,'rehook','Стрелка указывает к пристани. Сборщики отпустили груз и ушли по новой метке.');else speak(m,c,'Привод держит табличку. Сначала заглуши его импульсом резонатора.');}break;}
 case 'rehook':if(e&&near(A.far)){m.load={...A.far};go(m,c,'unload','Ива: «Им сказали “белое на склад”. Свернули не там, как и паром». Фонарь снова на ходу.');}break;
 case 'service':{
  if(!e)break;const x=playerService(m);
  if(!near(x,22)){if(near(service,90))speak(m,c,m.gate===0?'Подойди к подсвеченной стороне верстака.':'Работа ещё не закончена: перейди к следующей метке.');break;}
  if(m.route==='ridge'&&Math.abs(Math.sin(m.clock*2.35))>.58){speak(m,c,'Подвес движется. Нажми, когда метка на скобе совпадёт с неподвижной риской.');break;}
  m.gate++;if(m.gate>=(m.route==='ridge'?2:3))go(m,c,'wind','Фонарь даёт чистую полосу. На воротах зажёгся старый верхний огонь. Ада: «Огонь я вижу. Мне бы вас увидеть». Вторая метка навыка.');
  else speak(m,c,m.route==='ridge'?'Правая скоба села. Теперь зажми левый упор.':m.gate===1?'Вода в кружке. Теперь справа протри линзу.':'Стекло прозрачно. Проверь свет на центральной риске.');
  break;}
 case 'wind':if(e&&near(A.wind))go(m,c,'mount','Кнопик: «В хижине я смотрел, куда его тянет». На Корде рукав показывает к южному краю рамы.');break;
 case 'mount':if(e){if(near(windPosts[1],32))go(m,c,'sight','Лента видна Руну, но капитан далеко. Ада развернула белый треугольник между входными вехами. Найди место, откуда его видно по центру.');else if(near(windPosts[0],32))speak(m,c,'Ткань прилипает к поручню. Здесь её не видно с воды. Попробуй южное крепление.');}break;
 case 'sight':if(e){const j=rangePegs.findIndex(t=>near(t,23));if(j===1)go(m,c,'hut','В центральном просвете Ада перевернула треугольник. Ответ получен. Пора гасить старую линию в сигнальной будке.');else if(j>=0)speak(m,c,j===0?'Треугольник прячется за красной вехой. Сместись вдоль настила.':'Белый знак сливается с чёрной вехой. Другая стойка даст лучший угол.');}break;
 case 'hut':if(e&&near(A.keeper))go(m,c,'boss','Сторож тащит створку к старой метке. Пережди его проход и доберись до подвеса.',A.keeper);break;
 case 'boss':if(c.encounterCleared)go(m,c,'shutter','Привод замер. Теперь открой задвижку сам, иначе Рун не увидит ленту.');break;
 case 'shutter':if(e&&near(A.keeper,80))go(m,c,'choose','Рун закрыл верхний огонь. Полоса исчезла с песка. Ива: «Баржа ходит за водой. Камень стоит. Только рынок пусть не останется между».',A.dark);break;
 case 'choose':if(e){if(near(A.isle,60)||near(A.market,45))go(m,c,'barge','Баржа качается. Перейди по трём секциям и установи фонарь на последней. До установки можно вернуться к развилке.');else if(near(A.rock,60)||near(A.steps,45))go(m,c,'roofs','Ива уже наверху. Подай ей тележку у двух уступов, затем закрепи огонь. До установки можно передумать.');else if(near(A.dark))speak(m,c,'Справа дощатая баржа, слева каменные ступени. У входа на понравившийся причал возьмись за тележку.');}break;
 case 'barge':case 'roofs':{
  const market=m.stage==='barge';if(e&&near(A.dark,35)){go(m,c,'choose','Фонарь ещё не закреплён. Осмотри обе пристани.');break;}
  const at=(market?planks:roofs)[m.gate];
  if(at&&near(at,market?23:31)){
    if(m.gate<2){if(market){if(Math.abs(Math.sin(m.clock*2.1))<.62)m.gate++;}else if(e)m.gate++;}
    else if(e){m.branch=market?'float_market':'salt_steps';go(m,c,'kindle',market?'Ива: «Теперь касса хоть уплывёт по расписанию». Рун берёт первую вахту на барже.':'Рун: «Впервые не знаю, где обходить палубу». Ива: «Как все. Встань за мной».');}
  }break;}
 case 'kindle':if(e&&m.branch&&near(branchPoint(m))){m.cell=0;m.picked=false;go(m,c,'pilot','Ада: «Огонь вижу, а мелей с воды не различить. Скажешь, как идти?» На столе открыт план выбранной пристани. У буя ждёт '+cargoName(m)+'.');}break;
 case 'pilot':if(e&&m.branch){
  const j=nearIndex(pilotPads(branchPoint(m)),p,21);if(j<0)break;
  const next=soundChannel(m.branch,m.cell,j,wanted(m),m.picked);m.cell=next.cell;m.picked=next.picked;
  if(next.event==='shoal'){speak(m,c,'Ада проверяет глубину и даёт задний ход: «Там песок. Дай другой курс». Положение не изменилось.');break;}
  if(next.event==='early'){speak(m,c,'Ада: «Остановку не забудь. У светлого буя ещё машут!»');break;}
  if(next.event==='dock'){go(m,c,'ramp',m.first==='bread'?'На палубе пахнет хлебом. Ада подвела паром к свету. У края причала возьми рукоять трапа.':'Почтальон встаёт у сходней с письмами. Ада подвела паром к свету. У края причала возьми рукоять трапа.');break;}
  if(next.event==='pickup')speak(m,c,'Ада: «'+(m.first==='bread'?'Пекарь здесь. Даже закваску не расплескал!':'Почтальон на борту. Домой едут письма за всю зиму.')+' Теперь веди к флажку».');
  c.save();
 }break;
 case 'ramp':if(e&&near(branchPoint(m))){go(m,c,'punch','Трап коснулся причала. Теперь не Кнопику нужно искать переправу: он сам открыл путь для остальных.');}break;
 case 'punch':if(e&&near(branchPoint(m),80))go(m,c,'free','Кнопик: «Куда?» Ива протягивает билет: «Обратно. Первый раз могу продать такой». КОНЕЦ · Корда остаётся открытой.');break;
 case 'free':{
  const shops=pt(branchPoint(m).x-74,branchPoint(m).y-41);
  if(e&&!m.ride&&near(shops,24)){speak(m,c,m.branch==='float_market'?'Ива: «Первый рейс опоздал. Второй, думаю, тоже. Теперь хотя бы есть на что опаздывать». Рун записывает осадку парома мелом на плавучем борту.':'Ива сушит билеты прямо на каменных ступенях. Рун, впервые без вахты, держит место для мальчика с футбольным мячом.');break;}
  const a=m.ferryHome?A.land:branchPoint(m),b=m.ferryHome?branchPoint(m):A.land;
  if(m.summon){m.summon+=dt/5;if(m.summon>=1){m.summon=0;m.ferryHome=!m.ferryHome;speak(m,c,'Ада пришвартовалась. Позвони ещё раз, когда захочешь отплыть.');c.save();}break;}
  if(!m.ride&&e&&near(b,104)){m.summon=.001;speak(m,c,'Звук колокола долетел до другого берега. Ада разворачивает паром.');break;}
  if(!m.ride&&e&&near(a,104)){m.ride=.001;speak(m,c,'Ада ударила в колокол. «Четверг» отчаливает.');}
  if(m.ride){m.ride+=dt/9;const t=clamp(m.ride,0,1),v=t*t*(3-2*t);
   c.warp(a.x+(b.x-a.x)*v,a.y+(b.y-a.y)*v+Math.sin(v*Math.PI)*570);
   if(t>=1){m.ride=0;m.ferryHome=!m.ferryHome;speak(m,c,m.ferryHome?'Бухта прибытия. У колокола можно вернуться на новый причал.':'Новый причал. Ива уже продаёт билеты на следующий рейс.');c.save();}
  }break;}
 }
}
function playerService(m:MissionState){const offsets=m.route==='ridge'?[28,-28]:[-29,29,0];return pt(service.x+(offsets[m.gate]??0),service.y);}
function gateOpen(m:MissionState){return Math.cos(m.clock*(m.stage==='gateA'?1.5:2)+.55)>.08;}
export function serializeMission(m:MissionState){
 return {schema:1 as const,stage:m.stage,branch:m.branch,route:m.route,journal:m.journal.slice(0,320),first:m.first,...(m.stage==='balance'?{slots:[...m.slots]}:{}),...(m.stage==='pilot'?{cell:m.cell,picked:m.picked}:{}),ferryHome:m.stage==='free'&&m.ferryHome};
}
export function validMissionSave(x:unknown){
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const a=x as Partial<MissionState>,k=a.stage;if(a.route!=null&&a.route!=='ridge'&&a.route!=='coast')return false;
 if(a.schema!==1||!k||!keys.includes(k)||typeof a.journal!=='string'||a.journal.length>320||typeof a.ferryHome!=='boolean')return false;
 if(a.ferryHome&&k!=='free')return false;
 if(a.first!=null&&a.first!=='mail'&&a.first!=='bread'||a.slots!==undefined&&!validSlots(a.slots))return false;
 if(a.cell!==undefined&&(!Number.isInteger(a.cell)||a.cell<0||a.cell>=35||!isDock(a.branch)||pilotCharts[a.branch][Math.floor(a.cell/7)][a.cell%7]==='#')||a.picked!==undefined&&typeof a.picked!=='boolean')return false;
 return ['kindle','pilot','ramp','punch','free'].includes(k)?isDock(a.branch):a.branch===null;
}
// Tiny scenery is drawn in world-space and culled before any Canvas calls. Detailed atlas art is a separate layer.
type View={left:number,top:number,right:number,bottom:number,time:number};
type C2=CanvasRenderingContext2D;
export function drawMission(g:C2,m:MissionState,v:View,state:{player?:Point}={}){
 const player=state.player??missionSpawn(m);
 const seen=(p:Point,r=125)=>p.x+r>v.left&&p.x-r<v.right&&p.y+r>v.top&&p.y-r<v.bottom;
 const piece=(p:Point,fn:()=>void,r=125)=>{if(!seen(p,r))return;g.save();g.translate(p.x,p.y);fn();g.restore();};
 const rect=(x:number,y:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const line=(x:number,y:number,u:number,v:number,c:string,w=2)=>{g.beginPath();g.strokeStyle=c;g.lineWidth=w;g.moveTo(x,y);g.lineTo(u,v);g.stroke();};
 const oval=(x:number,y:number,rx:number,ry:number,c:string)=>{g.beginPath();g.fillStyle=c;g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fill();};
 const poly=(pts:number[][],color:string)=>{g.fillStyle=color;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const text=(s:string,y:number,color='#ffeed6',size=11)=>{g.fillStyle=color;g.textAlign='center';g.font='600 '+size+'px system-ui';g.fillText(s,0,y);};
 const post=(p:Point,on:boolean,flag=false)=>piece(p,()=>{
  oval(2,2,8,4,'#17322966');rect(-3,-17,6,20,'#593e32');rect(-3,-14,6,5,on?'#f7cd6c':'#d9654a');
  if(flag){poly([[1,-18],[15,-14],[4,-9]],on?'#f2c65f':'#e47b5c');}
 });
 const person=(p:Point,shirt:string,hat:string)=>piece(p,()=>{
  oval(0,4,10,5,'#18333255');rect(-7,-12,14,16,shirt);rect(-4,-21,9,10,'#dab289');rect(-7,-24,14,5,hat);rect(-3,-25,9,3,hat);line(2,-16,5,-16,'#3f3c35',1.8);
 });
 const lantern=(p:Point,on=false)=>piece(p,()=>{
  oval(2,5,17,6,'#293b3366');rect(-11,-1,22,6,'#485d56');rect(-9,-17,18,16,'#b3a477');rect(-6,-15,12,12,on?'#ffed93':'#c3d6c6');
  rect(-11,-20,22,4,'#43655d');line(-4,-20,-4,-27,'#41544f',2);line(4,-20,4,-27,'#41544f',2);line(-4,-27,4,-27,'#41544f',2);rect(-12,5,24,3,'#985f43');
 });
 const office=(p:Point,wide=false)=>piece(p,()=>{
  if(wide){g.rotate((m.stage==='raft'?(player.y-m.raftY)/40:0)*.055);rect(-55,-35,110,70,'#6a5a46');for(let y=-30;y<34;y+=9)rect(-51,y,102,7,'#ad8e64');rect(-59,-39,117,6,'#cd9767');rect(-59,34,117,5,'#cc9a70');}
  oval(2,3,25,9,'#35414066');rect(-17,-34,34,34,'#498b81');rect(-12,-28,24,15,'#223e41');rect(-8,-24,8,6,'#d9b677');rect(-21,-37,42,6,'#b95d42');rect(-18,-31,36,3,'#f3d9a1');rect(-17,-10,34,9,'#e1ba7d');text('КАССА',-3,'#514c3c',7);rect(10,-2,3,12,'#f5de9c');
 });
 const ferry=(p:Point,opacity=1)=>piece(p,()=>{
  g.globalAlpha=opacity;const y=Math.sin(v.time*1.6)*1.6;g.translate(0,y);
  oval(0,9,58,14,'#34767988');poly([[-59,-6],[53,-6],[64,-1],[49,11],[-46,12]],'#285257');
  poly([[-50,6],[54,5],[49,11],[-46,12]],'#ba6043');rect(-35,-17,69,13,'#e3cf9b');rect(-42,-19,84,3,'#c28751');
  for(let i=-29;i<=24;i+=10)rect(i,-15,6,7,'#477075');rect(-9,-29,22,11,'#e7d8aa');rect(-4,-25,10,5,'#506c69');
  rect(20,-32,7,13,'#394c4c');rect(20,-32,7,4,'#cb6d4b');text('ЧЕТВЕРГ',3,'#f2dbac',7);
  if(['punch','free'].includes(m.stage)&&!m.ride)poly([[-31,8],[-18,9],[-30,28],[-43,27]],'#ad9064');
 });
 const k=m.stage,at=keys.indexOf(k),view=missionView(m);
 if(at<=keys.indexOf('board')){person(A.iva,'#438e84','#a54e36');office(A.inlet);}
 if(k==='raft'||k==='moor'){
  for(const [i,p] of gates.entries()){post(pt(p.x,p.y-52),i<m.gate,true);post(pt(p.x,p.y+52),i<m.gate,true);}
  office(k==='raft'?pt(m.raftX,m.raftY):A.moor,true);person(pt(A.moor.x+36,A.moor.y-34),'#438e84','#a54e36');
  piece(A.moor,()=>{rect(18,-22,8,47,'#d5a945');for(let y=-20;y<23;y+=10)rect(18,y,8,3,'#634b31')});
 }else if(at>=keys.indexOf('reachLock')&&k!=='free')office(pt(A.moor.x+30,A.moor.y-20));
 // Freight stays visible on its chosen rack until the left hold is unloaded first.
 if(k==='balance'){
  for(const [i,p] of racks.entries())piece(p,()=>{
   rect(-39,-6,78,16,'#625542');for(let n=-37;n<38;n+=8)rect(n,-6,6,14,'#ad8d60');rect(-40,-7,79,3,'#dac38d');
   rect(-25,13,50,13,'#364c46');text((i?'ПРАВ. ':'ЛЕВ. ')+rackWeight(m.slots,i+1)+'/3',23,'#fff0c8',8);
  });
  const cargo=(j:number,t:Point)=>piece(t,()=>{
   const c=['#517b82','#af7044','#a87656'][j];oval(1,2,11,4,'#293b334d');
   if(j===0){rect(-11,-15,22,17,c);rect(-9,-12,18,8,'#e3d8b7');line(-9,-12,0,-6,c,1);line(9,-12,0,-6,c,1);}
   if(j===1){poly([[-11,-8],[11,-8],[8,2],[-8,2]],c);for(let n=0;n<3;n++)oval(-6+6*n,-10+(n%2)*2,4,6,'#ebc685');}
   if(j===2){rect(-6,-14,12,16,'#c4c6a9');rect(-7,-16,14,4,c);rect(-5,-6,10,5,'#927e55');}
   text(String(freight[j].weight),-19,'#fff5d5',12);
  });
  freight.forEach((f,j)=>cargo(j,m.carrying===j?pt(player.x+13,player.y-15):freightPoint(m.slots,j)));
 }
 if(k==='pilot'&&m.branch){
  const dock=branchPoint(m),chart=pilotCharts[m.branch],cell=m.cell,col=cell%7,row=Math.floor(cell/7);
  const mark=(x:number,y:number,pts:number,color:string)=>{const a=[];for(let i=0;i<pts*2;i++){const t=i*Math.PI/pts-Math.PI/2,r=i%2?2.3:5;a.push([x+r*Math.cos(t),y+r*Math.sin(t)]);}poly(a,color);};
  pilotPads(dock).forEach((t,i)=>piece(t,()=>{
   oval(1,2,11,6,'#374d4a');oval(0,0,10,7,'#c7ab73');g.save();g.rotate(i*Math.PI/2);poly([[0,-6],[5,1],[2,1],[2,5],[-2,5],[-2,1],[-5,1]],'#2f5052');g.restore();
  }));
  piece(dock,()=>{
   rect(-57,-162,114,97,'#544d41');rect(-54,-159,108,91,'#eedbb2');rect(-51,-155,102,13,'#355757');
   text(m.branch==='float_market'?'КАРТА • ПЛАВУЧИЙ РЫНОК':'КАРТА • СОЛЯНЫЕ СТУПЕНИ',-146,'#fff2cd',7);
   for(let y=0;y<5;y++)for(let x=0;x<7;x++){
    const t=chart[y][x],cx=-42+14*x,cy=-134+14*y;
    rect(cx-6,cy-6,13,13,t==='#'?'#d9b880':'#6c9d97');
    if(t==='#'){line(cx-3,cy-3,cx+3,cy+3,'#785d45',1.8);line(cx-3,cy+3,cx+3,cy-3,'#785d45',1.8);}
    if(t===wanted(m)&&!m.picked)mark(cx,cy,5,'#ffec9a');
    if(t==='D'){line(cx-3,cy-4,cx-3,cy+5,'#253e46',1.6);poly([[cx-2,cy-5],[cx+5,cy-3],[cx-2,cy]],'#fcdb86');}
    if(x===col&&y===row){oval(cx,cy,4.2,4.2,'#263f45');oval(cx,cy,2.1,2.1,'#fff3c9');}
   }
   line(-38,-65,-41,-57,'#755e43',3);line(38,-65,41,-57,'#755e43',3);
  },190);
  ferry(pt(dock.x+184-19*col,dock.y+63+7*row),.94);
 }
 if(['reachLock','gateA','gateB','lockExit'].includes(k)){
  for(const [i,p] of [A.lockA,A.lockB].entries())piece(p,()=>{
   const unlocked=k==='lockExit'||k==='gateB'&&i===0;
   for(const y of [-67,53])rect(14,y,14,18,'#5e716b');
   rect(18,-53,7,unlocked?16:110,'#767f69');
   rect(-15,-10,23,20,'#aa8e5e');oval(-3,-14,13,13,'#344e50');
   g.lineWidth=4;g.beginPath();g.strokeStyle='#94c9a1';const half=Math.acos(.08);g.arc(-3,-14,10,-half,half);g.stroke();const angle=m.clock*(i?2:1.5)+.55;line(-3,-14,-3+Math.cos(angle)*9,-14+Math.sin(angle)*9,'#ffe8ae',2.5);
  });
 }
 // Actual fixed horizon optics: the translucent etched silhouette coincides with both solid marks
 // only at the eastern detent. Light direction and silhouettes stay independent of frame rate.
 if(k==='photo'||k==='align'){
  detents.forEach((p,i)=>piece(p,()=>{rect(-5,-3,10,6,'#bf9665');for(let n=0;n<=i;n++)rect(-4+n*3,-4,1,7,'#5d503e')}));
  piece(A.ridge,()=>{
   const landmarks=(offset:number,ghost:boolean)=>{const c=ghost?'#fff0c8':'#315f5b';const x=offset;g.save();
    if(ghost)g.setLineDash([4,3]);g.lineWidth=ghost?2:4;g.strokeStyle=c;
    g.beginPath();g.moveTo(x-72,-30);g.lineTo(x-50,-59);g.lineTo(x-35,-65);g.lineTo(x-22,-48);g.lineTo(x-15,-31);g.moveTo(x-52,-33);g.quadraticCurveTo(x-40,-60,x-29,-32);g.stroke();
    g.strokeRect(x+32,-64,21,12);line(x+37,-52,x+34,-30,c,2);line(x+48,-52,x+52,-30,c,2);g.restore();};
   rect(-87,-81,174,64,'#274956e0');landmarks(0,false);
   if(k==='align'){const d=clamp((detents[2].x-player.x)*.36,-32,35);landmarks(d,true);text(Math.abs(d)<7?'СТВОР СОВПАЛ':'ОТКРЫТКА · НАЙДИ СТВОР',-68,'#ffe5ac',8);}
  });
 }
 if(at>=keys.indexOf('speakRun')&&k!=='free')person(A.run,'#6c6862','#3b525a');
 if(at>=keys.indexOf('hitch')&&at<=keys.indexOf('unload')){
  lantern(m.load);if(k==='tow'||k==='unload')piece(m.load,()=>{const d=dist(m.load,player);if(d<215){g.beginPath();g.strokeStyle='#8c6842';g.lineWidth=2;g.moveTo(0,1);const x=player.x-m.load.x,y=player.y-m.load.y;g.quadraticCurveTo(x*.48,y*.5+Math.max(1,8-d*.05),x,y);g.stroke();}});
  if(k==='float')marks.forEach((p,i)=>piece(p,()=>{g.strokeStyle=i===m.gate?'#fff4bf':'#dae4d380';g.lineWidth=3;g.beginPath();g.ellipse(0,0,17,9,0,0,Math.PI*2);g.stroke()}));
 }
 if(k==='measure'){
  for(let i=0;i<3;i++)piece(pumps[i],()=>{
   rect(-16,-28,32,31,'#4b6962');rect(-14,-26,28,5,['#c8914f','#62928e','#ab694b'][i]);
   oval(0,-6,9,10,'#c7ab79');oval(0,-6,5,6,'#52695f');
   for(let j=0;j<4;j++)line(0,-6,Math.cos(j*1.57)*9,-6+Math.sin(j*1.57)*9,'#a78d65',2.4);
   text(['ЗАЛИВ','КАНАЛ','СТОК'][i],-30,'#203f40',10);
  });
  piece({x:3006,y:2251},()=>{rect(-33,-39,65,41,'#243f43');
   for(const [i,[q,max]] of [[m.upper,4],[m.lower,3]].entries()){const x=-24+i*29;
    rect(x,-34,19,30,'#6b7366');rect(x+1,-4-29*q/max,17,29*q/max,'#8dcaba');
    for(let n=1;n<max;n++)rect(x,-4-30*n/max,7,1,'#e1ddc2');}
   text(m.upper+' / 4       '+m.lower+' / 3',11,'#29453d',9);
  });
 }
 if(k==='prove')cleats.forEach((p,i)=>piece(p,()=>{
  if(i===0){oval(0,0,13,5,'#786953');rect(-5,-11,11,10,'#685c4b');rect(-9,-12,18,4,'#756b54');}
  else {rect(-12,-27,25,30,'#a78b63');line(-11,-15,12,-16,'#f1deb2',3);line(-11,-12,8,-13,'#6b7265',1);}
  if(!(m.gate&(1<<i))){oval(0,-33,2,2,'#ffec92');}
 }));
 if(k==='tow'&&!m.route)towSigns.forEach((p,i)=>piece(p,()=>{
  rect(-2,-30,6,36,'#705e44');rect(-27,-35,54,13,'#365856');text(i?'КОСА →':'← КАМЕНЬ',-25,'#f8df99',8);
 }));
 if(k==='switchyard')piece(sortingPost,()=>{
  rect(-4,-25,8,29,'#776a54');poly([[-26,-30],[20,-30],[30,-24],[20,-18],[-26,-18]],m.rail>m.clock?'#6aac9c':'#ac7556');text('СКЛАД',-22,'#fff0c8',8);
  if(m.rail>m.clock)rect(-20,-14,40*Math.min(1,(m.rail-m.clock)/5),3,'#e5e9be');
 });
 if(k==='service')piece(service,()=>{
  rect(-42,-15,84,20,'#957a55');rect(-46,-18,91,5,'#cbb587');rect(-38,3,7,8,'#685f4a');rect(29,3,7,8,'#685f4a');
  if(m.route==='ridge'){line(-28,-20,28,-20,'#485a54',3);line(-1,-30,-1,-17,'#ffe6a5',2);line(20*Math.sin(m.clock*2.35),-24,20*Math.sin(m.clock*2.35),-15,'#875338',3);}
  else {rect(-33,-31,6,15,'#4f756d');line(-32,-30,-21,-28,'#4f756d',4);oval(27,-19,7,4,'#d7cba8');}
  const x=playerService(m).x-service.x;poly([[x-4,-35],[x+4,-35],[x,-30]],'#ffe59c');
 });
 if(k==='sight'){
  rangePegs.forEach((p,i)=>piece(p,()=>{rect(-8,-2,16,5,'#7c765c');rect(-1,-11,3,12,'#8b7b59');}));
  const index=rangePegs.findIndex(t=>inRange(t,player,31));
  if(index>=0)piece(player,()=>{
   rect(-43,-69,86,30,'#28474ce8');line(-38,-51,38,-51,'#71a498',2);
   rect(-18,-61,3,16,'#c87959');rect(16,-61,3,16,'#192e33');
   const px=[-17,0,17][index];poly([[px,-59],[px-6,-50],[px+6,-50]],'#fff1cb');
   text('ВИД С ПРИЧАЛА',-72,'#234241',7);
  });
 }

 if(k==='mount'||k==='wind'){
  for(const p of windPosts)post(p,true);piece(A.wind,()=>{rect(-2,-30,4,32,'#646356');poly([[1,-28],[7,-20],[7,7],[1,14],[-1,-10]],'#bf5946');rect(1,-12,6,6,'#eed7a1');});
 }
 if(['hut','boss','shutter'].includes(k))piece(A.keeper,()=>{
  rect(-124,-79,249,7,'#7f7462');rect(-124,-76,7,67,'#977f66');rect(118,-76,7,67,'#977f66');
  rect(-24,-49,48,36,'#748b7a');for(let y=-45;y<-12;y+=6)rect(-21,y,42,3,'#475e55');rect(23,-34,6,19,'#dcac5c');
 });
 if(at>=keys.indexOf('wind')&&!view.oldLightOff){piece(A.goal,()=>{
  g.globalAlpha=.38+.1*Math.sin(v.time);poly([[-200,-150],[-150,-150],[61,30],[36,38]],'#ffe59c');
 },250);}
 if(['choose','barge','roofs','kindle','pilot','ramp','punch','free'].includes(k)){
  planks.forEach((p,i)=>piece(p,()=>{const w=13;const y=Math.sin(v.time*2.1+(i===(m.gate%3)?0:i))*(k==='barge'?3:1.5);rect(-w,-7+y,w*2,15,'#a37f5d');for(let n=-10;n<12;n+=5)rect(n,-6+y,1,13,'#694f3f');}));
  roofs.forEach((p,i)=>piece(p,()=>{rect(-13,-8,26,12,'#b98266');rect(-16,-10,32,4,'#ce9270');rect(10,-4,4,12,'#e1c59a');}));
  if(m.branch){const dock=branchPoint(m);lantern(dock,at>=keys.indexOf('ramp'));
   if(at>=keys.indexOf('ramp'))piece(dock,()=>{g.globalAlpha=.24+.04*Math.sin(v.time);poly([[0,-16],[65,-41],[150,-42],[73,-26]],'#fbe5a0')},170);
   if(k==='punch'||k==='free'){office(pt(dock.x-22,dock.y+28));person(pt(dock.x-43,dock.y+36),'#438e84','#ad593d');person(pt(dock.x+30,dock.y-23),m.branch==='float_market'?'#666d61':'#9f8478','#3a5054');}
   if(k==='free')piece(pt(dock.x+55,dock.y-12),()=>{if(m.first==='bread'){rect(-11,-3,21,7,'#aa7854');for(let n=0;n<3;n++)oval(-7+n*6,-5,4,6,'#e3be80');}else {rect(-10,-13,20,16,'#527c80');rect(-8,-10,16,8,'#e7d9b8');line(-8,-10,0,-4,'#817763',1.2);line(8,-10,0,-4,'#817763',1.2);}});
  }
 }
 if(k==='free'&&m.summon){const a=m.ferryHome?A.land:branchPoint(m),b=m.ferryHome?branchPoint(m):A.land,t=m.summon;ferry(pt(a.x+(b.x-a.x)*t+55,a.y+(b.y-a.y)*t+Math.sin(t*Math.PI)*570+18));}
 else if(k==='free'&&m.ride)ferry(pt(player.x,player.y+3));
 else if(['ramp','punch','free'].includes(k)){
  const dst=m.ferryHome?A.land:branchPoint(m),fade=0;ferry(pt(dst.x+62+fade*190,dst.y+25+fade*96));
 }else {ferry(pt(A.land.x-130,A.land.y+160),.88);if(k==='choose'||k==='kindle')ferry(pt(A.dark.x+180,A.dark.y+115),.82);}
}
