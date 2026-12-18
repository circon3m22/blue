// The map, shoreline, bridge collisions and discovery chart all use the same coordinates.
export const WIDTH=6400,HEIGHT=4800,TILE=256;
export const districts=[
 ['landing','Бухта прибытия',760,3850,'#e5c986'],['floating','Плавучий квартал',1410,3290,'#df8a63'],
 ['mangroves','Мангры',2240,3000,'#83bd84'],['sluice','Шлюз',3000,2400,'#e2af4e'],
 ['ridge','Хребет',3500,1370,'#b4baad'],['lighthouse','Старый маяк',4550,1040,'#dc9d76'],
 ['shoal','Отмель',5250,2600,'#92d0c0'],['pier','Живой причал',5290,3800,'#e4ad85'],
].map(([id,name,x,y,color])=>({id,name,x,y,color}));
export const districtName=id=>districts.find(d=>d.id===id)?.name??'Корда';
export function districtAt(x,y){let best=Infinity,what='landing';for(const d of districts){const r=(d.x-x)**2+(d.y-y)**2;if(r<best){best=r;what=d.id}} return what;}
export function hash(x,y,k=0){let a=(Math.imul(x^173,374761393)+Math.imul(y^71,668265263)+Math.imul(k,271604417))|0;a=Math.imul(a^(a>>>13),1274126177);return((a^(a>>>16))>>>0)/4294967296;}
function smooth(points,n=3){let p=points;while(n--){const o=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];o.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]);}p=o;}return p;}
export const shore=smooth([[355,3780],[715,3525],[990,3140],[1350,2890],[1760,2860],[1640,2450],[1900,2170],[2320,2230],[2590,1880],[2800,1600],[2860,1200],[3150,1060],[3450,970],[3740,650],[4100,740],[4510,510],[4780,760],[4880,945],[5210,975],[5420,1270],[5240,1510],[5500,1710],[5670,2020],[5520,2330],[5870,2700],[5800,3110],[5650,3300],[6090,3710],[6060,4120],[5610,4450],[5310,4340],[4915,4160],[4470,4250],[4200,4460],[3800,4190],[3360,4200],[3100,3970],[2720,4280],[2420,4080],[2080,4200],[1630,4000],[1340,4270],[1120,4110],[775,4360],[510,4150]]);
export const lagoon=smooth([[1720,3550],[1960,3100],[2440,3260],[2830,2870],[3370,2680],[3450,2290],[4030,2190],[4490,2240],[4790,2570],[4730,2940],[4960,3250],[4670,3660],[4170,3780],[3890,3530],[3570,3830],[3080,3590],[2820,3860],[2540,3650],[2020,3820]]);
const inside=(x,y,p)=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
const make=(id,kind,width,pts,gate)=>({id,kind,width,pts,gate});
export const routes=[
 make('tidepath','trail',64,[[760,3850],[900,3750],[1025,3550],[1210,3510],[1410,3290]]),
 make('netwalk','bridge',41,[[760,3850],[1240,3810],[1660,3610],[1920,3240],[2240,3000]]),
 make('market','bridge',65,[[1410,3290],[1540,3060],[1730,3100],[1900,3000],[2180,3050],[2240,3000]]),
 make('roots','trail',48,[[1410,3290],[1720,3340],[2030,3150],[2240,3000],[2450,2770],[2740,2720],[3000,2400]]),
 make('cassafloat','bridge',72,[[1540,3060],[1730,3060],[2010,3040],[2180,3050]]),
 make('sluice-floor','bridge',85,[[2790,2280],[3210,2280]]),
 make('canal','bridge',65,[[2240,3000],[2530,3000],[2640,2770],[2790,2280],[3000,2400],[3210,2280]]),
 make('ridgewalk','trail',56,[[3000,2400],[3080,2110],[3070,1840],[3360,1750],[3500,1370]]),
 make('switchback','trail',88,[[3000,2400],[3300,2230],[3470,2090],[3240,2010],[3590,1880],[3350,1670],[3650,1530],[3500,1370],[3800,1340],[3980,1180],[4200,1230],[4550,1040]]),
 make('towshore','trail',71,[[4550,1040],[4700,1340],[4880,1570],[4880,1840],[5040,2070],[5040,2310],[5250,2600]]),
 make('towhigh','trail',80,[[4550,1040],[4470,1310],[4540,1540],[4420,1740],[4630,2000],[4730,2250],[4940,2360],[5250,2600]]),
 make('eastwalk','trail',75,[[5250,2600],[5420,2830],[5260,3090],[5300,3350],[5470,3500],[5290,3800],[5380,4010],[5480,3970],[5750,4010]]),
 // Side trips: herons nest above the main trail; a hand-wound floating footpath
 // ties the forgotten southern bank to the mangroves, not to the gated lagoon cut.
 make('reedbank','trail',37,[[2240,3000],[2290,3020],[2360,3075],[2330,3125]]),
 make('heron-spur','trail',33,[[3650,1530],[3710,1410],[3690,1255],[3780,1180],[3750,1095],[3830,945]]),
 {...make('thread-crossing','bridge',40,[[2330,3125],[2310,3250],[2245,3360],[2260,3490],[2345,3580],[2360,3670],[2300,3765]]),requiresNote:'thread'},
 make('salt','bridge',58,[[5290,3800],[5150,3900],[5080,4050],[5380,4010]]),
 make('lock-cut','bridge',64,[[1410,3290],[1620,2950],[1870,2770],[2300,2580],[2630,2410],[3000,2400]],'dry_channel'),
 make('lagoon-cut','bridge',55,[[2240,3000],[2940,3060],[3500,2890],[3970,2760],[4510,2930],[4920,2670],[5250,2600]],'lighthouse_sled'),
 make('southbank','bridge',64,[[5290,3800],[4670,3910],[3870,4150],[3070,4020],[2300,3990],[1600,3930],[760,3850]],'lights_out'),
];
// The long cuts are physical boardwalks, absent before they're repaired. Side roads remain free.
const ids=['arrival','drift_office','dry_channel','lighthouse_sled','lights_out','return_ticket'];
export function unlocked(id,state){if(!id)return true;const m=state?.hud??state?.mission??state??{};const done=m.completed??m.done??[];if(Array.isArray(done)&&done.includes(id)||done instanceof Set&&done.has(id)||done?.[id])return true;
 const ch=m.mission??m.chapter??m.chapterId??m.id;return ids.indexOf(ch)>ids.indexOf(id)||ch==='free_roam'||!!(m.ending||m.finished);}
const distSeg=(x,y,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(y-a[1])*v)/(u*u+v*v)));return (x-a[0]-t*u)**2+(y-a[1]-t*v)**2;};
// Constant-time segment queries in the movement loop. Never scan offshore geometry per road.
const bins=new Map,key=(x,y)=>Math.floor(x/TILE)+','+Math.floor(y/TILE);
for(const r of routes)for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],w=r.width*.6;
 for(let x=Math.floor((Math.min(a[0],b[0])-w)/TILE);x<=Math.floor((Math.max(a[0],b[0])+w)/TILE);x++)
 for(let y=Math.floor((Math.min(a[1],b[1])-w)/TILE);y<=Math.floor((Math.max(a[1],b[1])+w)/TILE);y++){
 const k=x+','+y,list=bins.get(k)??[];list.push([a,b,r]);bins.set(k,list);}}
export const routeOpen=(route,state)=>unlocked(route.gate,state)&&(!route.requiresNote||!!state?.notes?.has(route.requiresNote));
export function roadAt(x,y,state){for(const [a,b,r] of bins.get(key(x,y))??[]){if(routeOpen(r,state)&&distSeg(x,y,a,b)<=(r.width/2)**2)return r;}return null;}
// Horizontal shoreline intervals pre-indexed per row; exact point/edge math at query time.
function edges(p){const rows=new Map();for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if(a[1]===b[1])continue;for(let c=Math.floor(Math.min(a[1],b[1])/128);c<=Math.floor(Math.max(a[1],b[1])/128);c++){const row=rows.get(c)??[];row.push([a,b]);rows.set(c,row);}}return rows;}
const shoreRows=edges(shore),lagoonRows=edges(lagoon);
function onside(x,y,rows){let out=false;for(const [a,b] of rows.get(Math.floor(y/128))??[]){if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])out=!out;}return out;}
export function landAt(x,y){return onside(x,y,shoreRows)&&!onside(x,y,lagoonRows);}
export function lagoonAt(x,y){return onside(x,y,lagoonRows);}
export function terrainAt(x,y,state){
 const r=roadAt(x,y,state);if(r)return r.kind;
 if(!landAt(x,y))return 'water';if(creekAt(x,y))return 'shallow';
 const d=districtAt(x,y);if(d==='shoal')return x>5350?'shallow':'sand';if(d==='landing'||d==='pier'||d==='floating')return 'sand';if(d==='ridge'||d==='lighthouse'||d==='sluice')return 'stone';return 'grass';
}
export function moveOnIsland(x,y,dx,dy,state){
 if(![x,y,dx,dy].every(Number.isFinite))return{x:760,y:3850};
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/14));
 const pass=(u,v)=>terrainAt(u,v,state)!=='water'&&!solidAt(u,v);
 for(let i=0;i<Math.min(256,steps);i++){
 const sx=dx/steps,sy=dy/steps;
 if(pass(x+sx,y+sy)){x+=sx;y+=sy;}
 else if(pass(x+sx,y))x+=sx;else if(pass(x,y+sy))y+=sy;
 }return{x,y};}
export const discoveries=[
 ['door','Дверь без дома','На косяке зарубки роста. Стены унесло, а дети до сих пор приходят сюда мериться.',1030,3745],
 ['bench','Пустая лавка','Вместо досок — старые номера пристаней. Ближе всех к морю под сиденьем спрятался номер один.',1600,3200],
 ['wheel','Водяные часы','После шторма здесь перестали верить циферблатам. Часы под шлюзом отсчитывают высоту воды.',2860,2470],
 ['cairn','Немые колокола','Ветер перебирает три камня. С высокого слышен первый гудок парома, с низкого — плеск в лагуне.',3525,1510],
 ['rungs','Вторая лестница','Лестницу собрали из трёх трапов. Верхняя перекладина блестит: в прилив здесь всё ещё ходят.',2080,3090],
 ['waves','Семь волн','Три быстрые, две долгие, две почти без пены. Камни звучат каждый на своей ноте.',5010,2400],
 ['shadows','Маячные тени','На камне три зарубки от тени башни. Средняя указывает на ворота там, где когда-то был фарватер.',4290,1170],
 ['thread','Нитка через заводь','Отдай слабину, и пустые понтоны расползаются, как бусы. Теперь по ним можно срезать путь на южный берег.',2330,3125],
 ['rookery','Когда тебя не видно','Сначала села одна цапля. Вторая дождалась, пока первая сложит крылья. У третьей в клюве ветка: на Хребте будет ещё одно гнездо.',3830,945],
 ['ticket','Последний билет','На обороте билета нарисованы окна большого города. Дату так и не поставили.',5690,3970,'lights_out'],
].map(([id,title,text,x,y,gate])=>({id,title,text,x,y,gate}));
export function localDiscovery(x,y,state){return discoveries.find(d=>unlocked(d.gate,state)&&Math.hypot(x-d.x,y-d.y)<70)??null;}
// Exposed shoals, market creek and lock spillway can be waded safely. These aren't hidden walls.
export const creeks=[
 {width:160,pts:[[560,3830],[790,3700],[1040,3600],[1180,3380],[1390,3290],[1590,3160],[1830,3110],[2120,3050],[2330,3150],[2510,3280]]},
 {width:94,pts:[[1810,2490],[2050,2610],[2140,2890],[2230,3060],[2420,3120],[2530,3000],[2700,2670],[2880,2490],[3070,2350],[3320,2430],[3480,2490]]},
 {width:76,pts:[[4900,1880],[4960,2000],[5050,2210],[5200,2380],[5390,2520],[5620,2570]]},
 {width:128,pts:[[5860,4080],[5610,4070],[5460,3980],[5360,3890],[5220,3820],[5150,3640]]}
];
const obstacles=[[1310,3180,37,8],[1370,3083,37,8],[1475,3070,37,8],[1600,3120,37,8],[1200,3300,37,8],[1495,3380,37,8],[1680,3380,37,8],[1370,3160,63,7],[2740,2280,24,7],[3260,2320,35,7],[4495,989,27,7],[5510,3460,25,7],[5000,3960,46,8],[5020,4060,33,7],[5730,3930,38,7],[4605,965,25,6]];
export function solidAt(x,y){return obstacles.some(([u,v,w,h])=>Math.abs(x-u)<w&&Math.abs(y-v)<h);}
// The same structures that block feet also damp sound. These are world units,
// not camera pixels; the physical footprint stays untouched.
export function islandSoundOcclusion(x,y){
 return obstacles.filter(([u,v])=>(x-u)**2+(y-v)**2<=430**2).map(([x,y,w,h])=>({x,y,radius:Math.min(50,Math.max(w,h*2)),absorption:.52}));
}

export function creekAt(x,y){for(const r of creeks)for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i];if(distSeg(x,y,a,b)<=(r.width/2)**2)return true;}return false;}
