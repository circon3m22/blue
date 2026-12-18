// Korda – a single walkable island. Ground, paths, note markers & the chart share geometry.
// Screen origin/projection are owned by runtime, so the art never influences physics.
import {districts,shore,lagoon,routes,discoveries,landAt,terrainAt,hash,unlocked,routeOpen,TILE,creeks,creekAt} from './world-geo.mjs';
import {rect,path,poly,line,oval,fixture} from './world-props';
import {drawSideTrips} from './world-sidetrips';
import {fieldVisual} from './world-fieldnotes.mjs';
export {moveOnIsland,terrainAt,districtAt,districtName,localDiscovery,districts} from './world-geo.mjs';
export const BUGGY_START={x:1480,y:3190};
type C=CanvasRenderingContext2D;type P=number[][];type V={left:number;right:number;top:number;bottom:number;time:number};
const tau=Math.PI*2;
const inView=(v:V,x:number,y:number,rx=90,ry=130)=>x+rx>v.left&&x-rx<v.right&&y+ry>v.top&&y-ry<v.bottom;
const ridge:P=[[2690,2100],[2900,1650],[3020,1330],[3210,1280],[3380,1040],[3680,1020],[3840,910],[4140,960],[4200,1120],[4490,1320],[4810,1600],[4790,1910],[4500,2040],[4240,1950],[3910,2140],[3660,2090],[3350,2310],[2950,2220]];
const mang:P=[[1670,2700],[1950,2440],[2190,2530],[2540,2460],[2760,2630],[2790,2850],[2490,3000],[2410,3260],[2120,3430],[1720,3410],[1820,3040]];
const east:P=[[4960,1920],[5140,1720],[5520,2100],[5510,2450],[5710,2590],[5920,2890],[5800,3260],[5540,3430],[5190,3190],[4990,2870],[4930,2530]];
const sand='#dbc691',reef='#8dcbb9',ink='#244449';
type Prop={kind:string;x:number;y:number;s:number;v:number;gate?:string};
const fixed:Prop[]=[];
function place(kind:string,x:number,y:number,s=1,v=0,gate?:string){fixed.push({kind,x,y,s,v,gate});}
const row=(kind:string,x:number,y:number,dx:number,dy:number,n:number,s=1)=>{for(let i=0;i<n;i++)place(kind,x+dx*i,y+dy*i,s,i);};
// Deliberately staged silhouettes around (not on) the playable approaches.
for(const [x,y,v] of [[636,3830,0],[698,3782,1],[934,3803,2],[997,3650,0]])place('palm',x,y,1.3,v);
place('chair',843,3880,1.1);place('towel',875,3885,1.1,2);place('board',786,3918,1.1);
place('door',1030,3745,1.1);place('bench',1600,3200,1.2);place('boat',690,3990,1.4);
for(const [x,y,v] of [[1310,3180,0],[1370,3083,1],[1475,3070,2],[1600,3120,3],[1200,3300,1],[1495,3380,1],[1680,3380,0]])place('house',x,y,1.1,v);
place('workshop',1370,3160,1.35,1);place('market',1310,3240,1.25,2);place('market',1372,3252,1.25,1);
place('boat',1280,3380,1.1,2);place('boat',1680,3410,1.1,0);place('booth',1568,3040,1,1);
for(const [x,y] of [[1980,3180],[2090,3070],[2120,2940],[2230,2890],[2310,3040],[2480,2770]])place('roots',x,y,1.35);
place('gate',3010,2330,1.45);place('booth',2740,2280,1.3,1);place('house',3260,2320,1,1);
place('sleeve',3420,1335,1.4);place('sleeve',3560,1390,1.05);place('goal',3950,1210,1.5);
place('tower',4605,965,1.9);place('booth',4495,989,1.25,2);place('sleeve',4460,1000,1.4);
place('gate',4900,1880,1.2);place('boat',5390,2670,1);row('buoy',5430,2530,28,40,6);
place('gate',5280,3280,1.45);place('booth',5510,3460,1.35,2);place('saltshed',5000,3960,1.6);
place('saltshed',5020,4060,1,0);place('beacon',5480,3940,1.4);place('beacon',5080,4020,1.4);
place('house',5730,3930,1.2);place('bench',5700,3950,1.4);
row('bollard',5210,3790,29,4,7);row('bollard',5380,4040,38,-3,6);
place('crane',5395,3720,1.35);place('crane',5650,3900,.95,2);
place('wheel',2940,2340,1.15);place('wheel',3160,2250,1.1);place('winch',1530,3200,.9);place('winch',5240,3810,1.1);
place('net',1240,3350,.9,1);place('net',1790,3110,1.1);place('net',2180,3010,.85,1);place('net',5470,3815,1.05,0);
place('cairn',3470,1300,1.7);place('cairn',3735,1280,1.3,1);place('cairn',3220,1520,1.35,2);
place('buoy',5430,2630,1.7);place('buoy',5260,2470,1.35);place('cairn',5000,2410,1.35);place('beacon',4260,1140,1.0); 
for(const [x,y,z] of [[3070,1390,1.7],[3110,1350,1.5],[3170,1305,2.1],[3320,1225,1.6],[3370,1200,1.4],[3500,1120,1.8],[3620,1110,1.5],[3700,1020,2.0],[3830,1080,1.7],[4090,1040,1.4],[4420,855,1.5],[4670,840,1.6]])place('bluff',x,y,z,Math.round(x/10)%7);
place('wheel',2860,2470,1.3);place('winch',2893,2476,.85);
place('cairn',3490,1519,1,1);place('cairn',3528,1497,1.35,2);place('cairn',3566,1517,1.65,0);
place('beacon',4260,1179,.85);place('beacon',4290,1162,.95);place('beacon',4324,1178,.87);
place('wheel',2106,3095,1.0);place('bench',5660,3982,1.1);place('booth',5720,3960,.69,3);
// Hand-tied strips and bleached stone continue from the crossroads to the blind.
place('sleeve',3714,1386,.73);place('cairn',3698,1237,.66,1);
place('sleeve',3788,1177,.66);place('cairn',3758,1077,.7,1);
place('net',2358,3088,.75,2);place('bollard',2331,3148,.95);
place('bollard',2301,3760,1.05);place('buoy',2330,3702,1.15);
const fixedBuckets=new Map<string,Prop[]>();
for(const prop of fixed){const k=Math.floor(prop.x/TILE)+','+Math.floor(prop.y/TILE);if(!fixedBuckets.has(k))fixedBuckets.set(k,[]);fixedBuckets.get(k)!.push(prop);}
const region=(x:number,y:number)=>{let r=districts[0],best=Infinity;for(const d of districts){const n=(x-d.x)**2+(y-d.y)**2;if(n<best){best=n;r=d;}}return r.id;};
const memo=new Map<string,Prop[]>();const finished={mission:{finished:true},notes:new Set(['thread'])};
function cluster(a:number,b:number){
 const k=a+','+b;let prev=memo.get(k);if(prev)return prev;const props:Prop[]=[...(fixedBuckets.get(k)??[])];
 for(let i=0;i<32;i++){
 const x=(a+hash(a,b,i*3))*TILE,y=(b+hash(a,b,i*3+1))*TILE,u=hash(a,b,i*3+2),g=terrainAt(x,y,finished);
 if(g==='water'||g==='bridge'||g==='trail'||g==='shallow')continue;
 // Clear breathing room by entrances, docks, clues and machinery.
 if(fixed.some(p=>(p.x-x)**2+(p.y-y)**2<72*72)||discoveries.some(p=>(p.x-x)**2+(p.y-y)**2<95*95)||districts.some(d=>(d.x-x)**2+(d.y-y)**2<65*65))continue;
 const d=region(x,y), shade=d==='mangroves',stone=d==='ridge'||d==='lighthouse';
 let kind=shade?(i%4===0?'roots':i%4===1?'fern':'green'):stone?(i%4===0?'green':'stone'):(i%7===0?'palm':i%3===0?'green':'stone');
 if(i>(shade?25:stone?12:d==='shoal'?5:10))continue;
 props.push({kind,x,y,v:Math.floor(u*12),s:kind==='palm'?1.0+u*.36:kind==='roots'?.7+u*.45:kind==='green'?.42+u*.65:.4+u*.45});
 }
 props.sort((p,q)=>p.y-q.y);
 memo.set(k,props);return props;
}
// Immutable large shapes are retained as paths, not rebuilt at 60/120 Hz.
const retained=new Map<any,Path2D>();
function shape(points:P){let p=retained.get(points);if(!p){p=new Path2D();points.forEach(([x,y],i)=>i?p!.lineTo(x,y):p!.moveTo(x,y));p.closePath();retained.set(points,p);}return p;}
function fill(c:C,p:P,col:string){c.fillStyle=col;c.fill(shape(p));}
function edge(c:C,p:P,col:string,w:number){c.strokeStyle=col;c.lineWidth=w;c.stroke(shape(p));}
const innerSea='#64adab',ocean='#398f99';
const waterPatches=[
 [900,4110,265,50],[3320,2910,340,65],[4070,2560,190,75],[5400,2300,160,40],[6000,3030,160,45],[2140,3490,145,35],[5620,4220,170,47]
];
// Four seamless, low-contrast pigment textures keep the terrain readable up close.
// Built once at low resolution rather than allocating noise buffers every frame.
const grains=new Map<string,CanvasPattern>();
function grain(c:C,name:string){
 let p=grains.get(name);if(p)return p;
 const t=document.createElement('canvas'),N=128;t.width=t.height=N;const b=t.getContext('2d')!;const img=b.createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const f=hash(x,y,7),a=2*Math.PI*x/N,d=2*Math.PI*y/N;
 const fold=(Math.sin(2*a+d+.8*Math.cos(d))+Math.sin(a+4*d)+Math.cos(3*a-2*d))*.2;
 const bright=f+fold>.53, j=(y*N+x)*4;
 const rgb=bright?[255,249,203]:name==='sea'?[23,91,99]:name==='moss'?[61,89,55]:[100,77,54];
 img.data[j]=rgb[0];img.data[j+1]=rgb[1];img.data[j+2]=rgb[2];
 img.data[j+3]=Math.min(34,Math.round((name==='stone'?10:6)+Math.abs(f-.5)*16+Math.abs(fold)*18));}
 b.putImageData(img,0,0);p=c.createPattern(t,'repeat')!;grains.set(name,p);return p;
}
function paintGround(c:C,v:V,t:number){
 rect(c,ocean,v.left-1,v.top-1,v.right-v.left+2,v.bottom-v.top+2);
 c.lineJoin='round';edge(c,shore,'#519fa1',194);edge(c,shore,reef,110);edge(c,shore,'#b7dfc8',42);edge(c,shore,'#f1ead0',12);
 fill(c,shore,sand);c.save();c.clip(shape(shore));
 // Sheltered strip, moss on the ridge, marsh behind the quay.
 edge(c,shore,'#e7d29d',55);fill(c,ridge,'#b3b990');edge(c,ridge,'#c7c69b',30);fill(c,mang,'#9fb792');edge(c,mang,'#a9b791',49);fill(c,east,'#c4c6a0');
 // Layered limestone ledges are contours, not invisible walls.
 for(let i=0;i<4;i++){const j=i*44;line(c,['#ceca9f','#99a88d','#c1c2a0','#dbd1ac'][i],8,[[2930+j,2000+j*.22],[3180+j,1800+j*.2],[3230+j,1630+j*.7],[3440+j,1610+j*.2],[3540+j,1480+j*.5],[3730+j,1520+j*.5],[3860+j,1420+j*.6],[4040+j,1440+j*.4],[4180+j,1350+j*.6]]);}
 edge(c,lagoon,'#d7cfa6',44);fill(c,lagoon,innerSea);edge(c,lagoon,'#b6d5b9',18);
 for(const r of creeks){c.lineCap='round';line(c,'#e1d4ae',r.width+23,r.pts);line(c,'#a4cbb6',r.width+8,r.pts);line(c,'#78b6a9',r.width,r.pts);line(c,'#69a9a2',r.width*.62,r.pts);}
 c.restore();
 c.fillStyle=grain(c,'sand');c.fillRect(v.left,v.top,v.right-v.left,v.bottom-v.top);
 for(const [x,y,rx,ry] of waterPatches)if(inView(v,x,y,rx,ry)&&!landAt(x,y)){oval(c,'#83bdaf',x,y,rx,ry);oval(c,'#90c5b5',x-11,y-6,rx*.74,ry*.68);}
 // Ground marks in world-space: no jitter/swimming across the surface on movement.
 const ax=Math.floor(v.left/96)-1,bx=Math.floor(v.right/96),ay=Math.floor(v.top/96)-1,by=Math.floor(v.bottom/96);
 for(let y=ay;y<=by;y++)for(let x=ax;x<=bx;x++){
 const f=hash(x,y),xx=(x+f)*96,yy=(y+hash(x,y,3))*96;
 if(!landAt(xx,yy)||creekAt(xx,yy)){
 const drift=4*Math.sin(t*.8+f*10);
 for(let j=0;j<3;j++){const wx=xx+drift+j*8,wy=yy+j*3;line(c,j===1?'#e1efd06b':'#226a814d',j===1?2:1.6,[[wx,wy+2],[wx+10+f*10,wy],[wx+18+f*13,wy+1]]);}
 if(f>.92){const ox=xx+5*Math.sin(t*.55+xx),oy=yy+2*Math.cos(t+yy);poly(c,'#285d6e70',[[ox-6,oy],[ox+4,oy-2],[ox+7,oy],[ox+4,oy+2]]);poly(c,'#285d6e70',[[ox-4,oy],[ox-9,oy-3],[ox-9,oy+3]]);}
 }else{
 for(let j=0;j<5;j++){const g=hash(x*11+j,y,4);const tx=xx+j*7,ty=yy+g*16;if(f>.72&&j===0){line(c,'#8a9d655e',2,[[tx-3,ty-4],[tx,ty],[tx+2,ty-7]]);}else rect(c,g>.5?'#ffedc15a':'#a1906945',tx,ty,2+g*5,1.8);}
 }}
}
function roads(c:C,v:V,state:any){for(const r of routes){
 if(!routeOpen(r,state))continue;
 const b=r.kind==='bridge',w=r.width;
 c.lineJoin='round';c.lineCap='round';
 if(!r.pts.some(([x,y],i)=>{if(!i)return false;const a=r.pts[i-1];return Math.max(x,a[0])+w>v.left&&Math.min(x,a[0])-w<v.right&&Math.max(y,a[1])+w>v.top&&Math.min(y,a[1])-w<v.bottom;}))continue;
 line(c,b?'#795e47':'#b7a982',w+5,r.pts);line(c,b?'#bc9c71':'#d0bc93',w,r.pts);
 if(!b){line(c,'#dcc99f',w*.75,r.pts);c.setLineDash([12,32]);line(c,'#bfb18d',1.8,r.pts);c.setLineDash([]);}
 for(let i=1;i<r.pts.length;i++){
 const [x0,y0]=r.pts[i-1],[x1,y1]=r.pts[i],len=Math.hypot(x1-x0,y1-y0),dx=(x1-x0)/len,dy=(y1-y0)/len;
 for(let n=0;n<len;n+=b?16:93){const x=x0+dx*n,y=y0+dy*n;if(!inView(v,x,y,w,w))continue;
 if(b){const a=w*.48;line(c,'#8f7658',2,[[x-dy*a,y+dx*a],[x+dy*a,y-dx*a]]);if(n%64===0){for(const sign of [-1,1]){const xx=x+sign*dy*a,yy=y-sign*dx*a;rect(c,'#645846',xx-2,yy-5,4,7);rect(c,'#e4be87',xx-2,yy-6,4,2);}}}
 else {for(const side of [-1,1])line(c,'#b8a88391',2,[[x+side*dy*w*.26,y-side*dx*w*.26],[x+side*dy*w*.26+dx*17,y-side*dx*w*.26+dy*17]]);}
 }}
 }}
const decks=[
 [1210,3160,440,187],[1295,3130,140,56],[1390,3025,192,87],[2705,2220,112,122],[2975,2325,120,98],
 [4415,965,170,160],[5450,3460,116,76],[5270,3775,225,55],[5450,3900,112,85],[5050,4015,120,52],[5615,3960,161,70]
];
function deck(c:C,v:V,x:number,y:number,w:number,h:number){
 if(!inView(v,x+w/2,y+h/2,w/2+6,h/2+8))return;
 rect(c,'#7f7357',x,y+5,w,h);rect(c,'#b49872',x,y,w,h);
 for(let yy=y+3,j=0;yy<y+h-2;yy+=9,j++){
 rect(c,j%4===0?'#d1b38d':'#c3a67e',x+2,yy,w-4,7);rect(c,'#89775c',x+10+(j*29)%(w-24),yy,1,7);}
}
export function drawWorld(c:C,v:V,state:any){
 const t=Number(v.time??state?.time??0);const night=unlocked('lighthouse_sled',state);
 c.save();c.imageSmoothingEnabled=false;
 paintGround(c,v,t);roads(c,v,state);for(const d of decks)deck(c,v,d[0],d[1],d[2],d[3]);
 // Painted strips on landing rock and waterline marks; storm shifted the markers onto land.
 if(inView(v,775,3820,180,180))for(let i=0;i<3;i++){poly(c,'#a89f82',[[703+i*33,3820+i*19],[726+i*33,3800+i*19],[740+i*33,3804+i*19],[718+i*33,3826+i*19]]);line(c,'#f4e3bf',3,[[705+i*33,3819+i*19],[728+i*33,3803+i*19]]);}
 if(inView(v,3950,1210,200,120)){line(c,'#eee4c28c',2,[[3850,1215],[3850,1290],[4050,1290],[4050,1215]]);line(c,'#eee4c28c',2,[[3910,1215],[3910,1255],[3990,1255],[3990,1215]]);}
 // The emergency ladder has an actual latch and counterweight on opposite sides.
 if(inView(v,2080,3090)){const x=2080,y=3090;line(c,'#534e39',5,[[x-32,y-17],[x+10,y+6]]);line(c,'#534e39',5,[[x-38,y-4],[x+4,y+19]]);for(let n=0;n<6;n++)line(c,'#dbbc87',3,[[x-32+n*7,y-17+n*4],[x-38+n*7,y-4+n*4]]);}
 if(inView(v,5010,2400)){for(let i=0;i<7;i++){const a=i/6*Math.PI-2.85;oval(c,'#9b9d81',5010+Math.cos(a)*25,2400+Math.sin(a)*16,5.5,4);}oval(c,'#7cb4a7',5010,2402,13,6);oval(c,'#b3d5bd',5010,2402,6+(t%1)*3,1.4);}
 drawSideTrips(c,v,state,t);
 // Two distant breakwaters visibly mark the two possible approaches.
 if(inView(v,5330,3960,360,240))for(let i=0;i<11;i++){const x=5020+i*10;rect(c,i%2?'#b9b696':'#d8caa5',x,4050-i*4,11,45);}
 const items:Prop[]=[];
 for(let b=Math.floor((v.top-34)/TILE);b<=Math.floor((v.bottom+275)/TILE);b++)
 for(let a=Math.floor((v.left-120)/TILE);a<=Math.floor((v.right+120)/TILE);a++){
 if(a<0||b<0||a>25||b>19)continue;
 for(const p of cluster(a,b))if(inView(v,p.x,p.y,95*p.s,200*p.s)&&unlocked(p.gate,state))items.push(p);
 }
 const ferryDone=unlocked('lights_out',state),salt=(state?.hud?.branch??state?.mission?.branch)==='salt_steps';
 // The mission renderer drives the single actual ferry; the chosen market moves with its berth.
 if(ferryDone){
 const x=salt?5030:5560,y=salt?4020:3950;
 if(inView(v,x,y,200,160))items.push({kind:'market',x,y,s:1.26,v:2},{kind:'net',x:x+68,y:y+11,s:.9,v:3},{kind:'chair',x:x-48,y:y+24,s:1.15,v:1});
 }

 if(state?.buggy&&inView(v,state.buggy.x,state.buggy.y))items.push({kind:'buggy',x:state.buggy.x,y:state.buggy.y,s:1.15,v:0});
 items.sort((p,q)=>p.y-q.y);
 for(const p of items){
 c.save();c.translate(p.x,p.y);if(p.kind==='buggy'){c.rotate(state.buggy.angle||0);c.scale(1.0,1.0);}else c.scale(p.s,p.s/.72);
 fixture(c,p.kind,p.v,t,night);c.restore();}
 // Light belongs to the world, not a floating HUD panel.
 if(!ferryDone&&!state?.hud?.oldLightOff&&inView(v,4605,804,880,500)){
 c.save();c.translate(4605,965-136*1.9/.72);c.rotate(t*.36);const g=c.createLinearGradient(0,0,690,0);
 g.addColorStop(0,night?'#fff5b278':'#fff4bf54');g.addColorStop(1,'#fff6b100');c.fillStyle=g;path(c,[[0,0],[690,-68],[690,68]],true);c.fill();c.restore();}
 if(night)rect(c,ferryDone?'#263c6130':'#3e446627',v.left,v.top,v.right-v.left,v.bottom-v.top);
 for(const d of discoveries)if(inView(v,d.x,d.y)&&unlocked(d.gate,state)&&!state?.notes?.has(d.id)){
 const a=state&&fieldVisual(state,d);
 if(a){for(let i=0;i<a.points.length;i++){const p=a.points[i],hot=i===a.active;const r=hot?13+1.3*Math.sin(t*4):8;oval(c,hot?'#fff0a46b':'#173e493b',p.x,p.y,r,r*.75);
 line(c,hot?'#835e2d':'#4c675b',2,[[p.x-4,p.y],[p.x,p.y-4],[p.x+4,p.y],[p.x,p.y+4],[p.x-4,p.y]]);
 if(hot){c.save();c.font='bold 12px system-ui';c.textAlign='center';c.strokeStyle='#334a46';c.lineWidth=3;const cue=a.hint||p.label;c.strokeText(cue,p.x,p.y-18);c.fillStyle='#fff0c8';c.fillText(cue,p.x,p.y-18);c.restore();}
 }}else{c.save();c.translate(d.x+13,d.y-32);line(c,'#805f3b',2,[[-4,0],[0,-5],[4,0],[0,5],[-4,0]]);rect(c,'#fff1c8',-1,-1,2,2);c.restore();}
 }
 c.restore();
}
export function drawMap(c:C,w:number,h:number,state:any){
 c.save();rect(c,'#122c36',0,0,w,h);const compact=w<360||h<210;
 const pad=compact?5:12,s=Math.min((w-2*pad)/6000,(h-2*pad)/4350);
 const ox=(w-6000*s)/2-220*s,oy=(h-4350*s)/2-360*s;
 c.translate(ox,oy);c.scale(s,s);c.lineJoin='round';c.lineCap='round';
 c.strokeStyle='#22404a';c.lineWidth=1/s;for(let x=0;x<6500;x+=500)line(c,'#223e48',.65/s,[[x,350],[x,4700]]);
 for(let y=400;y<4800;y+=500)line(c,'#223e48',.65/s,[[200,y],[6270,y]]);
 edge(c,shore,'#4d7975',25);fill(c,shore,'#446457');fill(c,ridge,'#74846a');fill(c,mang,'#3b6452');fill(c,lagoon,'#345e65');for(const r of creeks)line(c,'#5e8a7f',r.width*.63,r.pts);
 edge(c,lagoon,'#72a395',8);
 for(const r of routes){if(!routeOpen(r,state))continue;c.setLineDash(r.kind==='bridge'?[16,10]:[]);line(c,r.kind==='bridge'?'#86b7a7':'#d2ba85',Math.max(9,1/s),r.pts);}c.setLineDash([]);
 for(let i=0;i<districts.length;i++){
 const d=districts[i];oval(c,'#193b3c',d.x,d.y,(compact?3:4)/s,(compact?3:4)/s);oval(c,d.color,d.x,d.y,2/s,2/s);
 if(!compact||w>230){c.font='600 '+(compact?8:Math.max(9,Math.min(w/55,14)))/s+'px system-ui';c.fillStyle='#f3ead2';c.strokeStyle='#213e42';c.lineWidth=3/s;c.textAlign=d.id==='lighthouse'||d.id==='pier'||d.id==='shoal'?'right':'left';const x=d.x+(c.textAlign==='right'?-7:7)/s;
 c.strokeText(d.name,x,d.y-7/s);c.fillText(d.name,x,d.y-7/s);}
 }
 const p=state?.player;if(p){oval(c,'#0e2931',p.x,p.y,6/s,6/s);oval(c,'#f2ede1',p.x,p.y,3.8/s,3.8/s);}
 const target=state?.target;if(target&&Number.isFinite(target.x)&&Number.isFinite(target.y)){
 const {x,y}=target,r=6/s;line(c,'#ffb85f',2/s,[[x,y-r],[x+r,y],[x,y+r],[x-r,y],[x,y-r]]);}
 if(state?.cv?.trailSense){
 const labels:Record<string,string>={'lock-cut':'Обход шлюза','lagoon-cut':'Мост через лагуну','southbank':'Южный настил'};
 for(const r of routes){if(!r.gate||!unlocked(r.gate,state))continue;
 c.setLineDash([6/s,4/s]);line(c,'#f9d176',2/s,r.pts);c.setLineDash([]);
 if(!compact){const [x,y]=r.pts[Math.floor(r.pts.length/2)];c.font='bold '+10/s+'px system-ui';c.textAlign='center';c.lineWidth=3/s;c.strokeStyle='#244b46';c.strokeText(labels[r.id],x,y+16/s);c.fillStyle='#ffe0a0';c.fillText(labels[r.id],x,y+16/s);}
 }
 }
 for(const v of state?.hud?.extraTargets??[]){if(!Number.isFinite(v.x)||!Number.isFinite(v.y))continue;const r=3.2/s;line(c,'#f3d9a8',1.8/s,[[v.x-r,v.y],[v.x,v.y-r],[v.x+r,v.y],[v.x,v.y+r],[v.x-r,v.y]]);}
 // A small survey seal marks a visit without filling the whole atlas with quest icons.
 for(const d of discoveries)if(state?.notes?.has(d.id)){c.save();c.translate(d.x,d.y);line(c,'#f9d79c',1.8/s,[[-3/s,0],[-.5/s,2/s],[4/s,-3/s]]);c.restore();}
 c.restore();
 if(!compact){
 c.save();const sx=w-30,sy=30;c.font='bold 10px system-ui';c.fillStyle='#bdd2ba';c.textAlign='center';c.fillText('С',sx,sy-9);
 poly(c,'#e1c798',[[sx,sy-5],[sx-4,sy+10],[sx,sy+7]]);poly(c,'#728c80',[[sx,sy-5],[sx+4,sy+10],[sx,sy+7]]);
 c.restore();
 }
}
export {fieldNoteHint,stepFieldNotes,fieldNoteEntries,FIELD_NOTE_COUNT} from './world-fieldnotes.mjs';
