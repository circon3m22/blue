// The same warm sand, sea-glass shallows and broken whitecaps as the beach.
// Shore, lagoon and wadeable creeks are sampled from the authoritative geography;
// this is a paint layer, never a new collision map.
import {shore,lagoon,creeks,landAt,districts} from './world-geo.mjs';
import {noise,hash,clamp,mix} from '../lab/math';
type C=CanvasRenderingContext2D;
type View={left:number;top:number;right:number;bottom:number};
const S=192,N=96,STEP=S/N,CELL=12,G=S/CELL+1,range=170;
type Segment={x:number;y:number;dx:number;dy:number;inv:number;w:number;creek:boolean};
const bins=new Map<number,Segment[]>(),key=(x:number,y:number)=>(y+256)*1024+x+256;
function register(points:number[][],loop:boolean,w:number){
 const n=loop?points.length:points.length-1;
 for(let i=0;i<n;i++){
  const [x,y]=points[i],[bx,by]=points[(i+1)%points.length],dx=bx-x,dy=by-y;if(!dx&&!dy)continue;
  const s={x,y,dx,dy,inv:1/(dx*dx+dy*dy),w,creek:!loop};
  const m=range+w+CELL;
  for(let b=Math.floor((Math.min(y,by)-m)/S);b<=Math.floor((Math.max(y,by)+m)/S);b++)
   for(let a=Math.floor((Math.min(x,bx)-m)/S);a<=Math.floor((Math.max(x,bx)+m)/S);a++){
    const k=key(a,b);let list=bins.get(k);if(!list)bins.set(k,list=[]);list.push(s);
   }
 }
}
register(shore,true,0);register(lagoon,true,0);for(const r of creeks)register(r.pts,false,r.width/2);
const blank:Segment[]=[];
function sample(x:number,y:number,list:Segment[]){
 let coast2=range*range,creek=range;
 for(const s of list){
  const px=x-s.x,py=y-s.y,u=clamp((px*s.dx+py*s.dy)*s.inv);
  const a=px-u*s.dx,b=py-u*s.dy,dd=a*a+b*b;
  if(s.creek){if(dd<(range+s.w)**2)creek=Math.min(creek,Math.sqrt(dd)-s.w);}
  else coast2=Math.min(coast2,dd);
 }
 const d=(landAt(x,y)?1:-1)*Math.sqrt(coast2);
 // This eastern tidal flat is explicitly wadeable in terrainAt. The scene
 // previously painted miles of dry sand over it. Feather its landward edge
 // along the same district bisectors instead of drawing a rectangular pond.
 let shelf=range,waveShelf=range;
 if(x>5285&&x<6480){
   const mx=5250,my=2600,m2=(x-mx)**2+(y-my)**2;
   let bank=x-5350;
   for(const z of districts){if(z.id==='shoal')continue;
     const m=((x-z.x)**2+(y-z.y)**2-m2)/(2*Math.hypot(z.x-mx,z.y-my));
     bank=Math.min(bank,m);
   }
   const basin=-bank*.68+(noise(x/93,y/54)-.5)*16;
   shelf=Math.max(-36,basin);
   // Wave phase can keep travelling over a uniformly shallow shelf. Clamp
   // physical depth, not the distance the travelling wave has covered.
   waveShelf=Math.min(shelf,basin*.57)+clamp(d,-130,45)*.34*clamp((-shelf-18)/13);
 }
 return [Math.min(d,creek,shelf),Math.min(d,creek,waveShelf)];
}

const smooth=(a:number,b:number,x:number)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const color=(r:number,g:number,b:number)=>0xff000000|(clamp(b,0,255)<<16)|(clamp(g,0,255)<<8)|clamp(r,0,255);
function shade(a:number,b:number,f:number,v:number,blue=1){
 return color(mix(a>>16,b>>16,f)+v*.70,mix(a>>8&255,b>>8&255,f)+v,mix(a&255,b&255,f)+v*blue);
}
type Tile={base:HTMLCanvasElement;id:number;ox:number;oy:number;idx:Uint16Array;dist:Float32Array;phase:Uint8Array;approach:Uint8Array;cross:Uint8Array};
// Keep a bounded working set; no retessellation and no whole-screen pixel readbacks.
const cache=new Map<number,Tile>();
const biome=(x:number,y:number,cx:number,cy:number,rx:number,ry:number)=>1-smooth(.35,1,((x-cx)/rx)**2+((y-cy)/ry)**2);
const sandLight=0xfff3cd,sandWet=0xd6c19a;
// Native beach's F2-F1 caustic and granular foam lace, in a small periodic
// atlas. World-coordinate indexing keeps the pattern continuous at tile seams.
const net=new Uint8Array(128*128),lace=new Uint8Array(128*128);
let oceanReady=false;
function warmOcean(){
 if(oceanReady)return;oceanReady=true;
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){
  const x=i/8,y=j/8;let near=10,next=10;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=Math.floor(x)+dx,b=Math.floor(y)+dy;
   const u=a+.1+hash(a&15,b&15)*.8-x,v=b+.1+hash((a&15)+84,b&15)*.8-y,d=u*u+v*v;
   if(d<near){next=near;near=d;}else if(d<next)next=d;}
  net[i+j*128]=Math.round(255*clamp(1-(next-near)*5.7)**2);
  lace[i+j*128]=Math.round(255*(noise(i/3,j/2)*.65+hash(i,j)*.35));
 }
}
const texel=(x:number,y:number)=>(x&127)+((y&127)<<7);

// The physics and the tile raster query exactly the same interpolated bathymetry.
const fields=new Map<number,{bed:Float32Array;wave:Float32Array}>();
function fieldAt(a:number,b:number){
 const id=key(a,b);let f=fields.get(id);if(f)return f;
 f={bed:new Float32Array(G*G),wave:new Float32Array(G*G)};const seg=bins.get(id)??blank;
 for(let j=0;j<G;j++)for(let i=0;i<G;i++){
  const [bed,wave]=sample(a*S+i*CELL,b*S+j*CELL,seg);f.bed[j*G+i]=bed;f.wave[j*G+i]=wave;
 }
 fields.set(id,f);if(fields.size>144)fields.delete(fields.keys().next().value!);
 return f;
}
function gridHeight(x:number,y:number,wave=false){
 const a=Math.floor(x/S),b=Math.floor(y/S),f=fieldAt(a,b)[wave?'wave':'bed'];
 const i=(x-a*S)/CELL,j=(y-b*S)/CELL,ix=Math.floor(i),iy=Math.floor(j),k=iy*G+ix;
 return mix(mix(f[k],f[k+1],i-ix),mix(f[k+G],f[k+G+1],i-ix),j-iy);
}
export function coastHeight(x:number,y:number){
 const d=gridHeight(x,y);return d+edgeGrit(d,noise(x/13,y/8),noise(x/45,y/27));
}
// Fine-scale grain mustn't erase a narrow lip of land between the collision
// boundary and the wave crest. Keep larger undulations farther from zero.
const edgeGrit=(d:number,rough:number,broad:number)=>((rough-.5)*8+(broad-.5)*12)*mix(.39,1,smooth(2,28,Math.abs(d)));
function surfPhase(x:number,y:number,rough:number){
 return Math.round(128+Math.sin(x*.021+y*.015)*40+(noise(x/30,y/22)-.5)*39+(rough-.5)*14);
}
const sine=Float32Array.from({length:256},(_,i)=>Math.sin(Math.PI*i/128));
// As in the native beach, three wave components create long swash, a
// shorter rebound and soft interruptions along the crest. The immutable
// low-resolution masks share the same 11 Hz clock as the contact solver.
const BEATS=32;
export const coastBeat=(t:number)=>Math.floor(t*11)&(BEATS-1);
const surge=(clock:number,p:number)=>sine[(clock+p)&255]*9.7+sine[(clock*2+p*2)&255]*3.1+sine[(clock*3+p+17)&255]*.94;

export function coastPhase(x:number,y:number){return surfPhase(x,y,noise(x/13,y/8));}
export function tideHeight(phase:number,t:number){return surge(coastBeat(t)*8,phase);}
// Damp sand remembers the latest outgoing waves for a fraction of a second.
const dampRunup=new Float32Array(BEATS*256);
for(let beat=0;beat<BEATS;beat++)for(let p=0;p<256;p++){
 let reach=-Infinity;
 for(let age=1;age<=8;age++)reach=Math.max(reach,-surge(((beat-age)&(BEATS-1))*8,p)-(age-1)*1.45);
 dampRunup[(beat<<8)|p]=reach;
}
const ebbDamp=(height:number,beat:number,phase:number)=>clamp((dampRunup[(beat<<8)|(phase&255)]-height)/5);
export const coastDampness=(height:number,phase:number,t:number)=>height<-3?0:ebbDamp(height,coastBeat(t),phase);


// Integrated wave number. Crests travel towards rising bed height, but
// slow and bunch as depth drops; a second shallower-angle train crosses them.
function refraction(d:number,x:number,y:number,nx:number,ny:number){
 const depth=clamp(-d,0,420);
 const wind=clamp(nx*.68-ny*.73,-1,1);
 return [(-depth*.088-1.42*(1-Math.exp(-depth/17)))*40.74+16*Math.sin(x*.021+y*.015)+6*wind,
  (-depth*.064-1.12*(1-Math.exp(-depth/24)))*40.74+26*Math.sin(x*.030-y*.019)-8*wind];
}
// Probe uses the same phase law as the pixel renderer and the same wet mask as
// the reactive solver. Test the perimeter from geography without test canvas.
export function coastalSample(x:number,y:number,t:number){
 const height=coastHeight(x,y),d=gridHeight(x,y,true),dx=gridHeight(x+4,y,true)-gridHeight(x-4,y,true),dy=gridHeight(x,y+4,true)-gridHeight(x,y-4,true);
 const inv=1/Math.max(1,Math.hypot(dx,dy)),phase=coastPhase(x,y),beat=coastBeat(t),clock=beat*8;
 const [a,b]=refraction(d,x,y,dx*inv,dy*inv);
 return {height,wet:height+surge(clock,phase)<0,nx:dx*inv,ny:dy*inv,
  incoming:sine[(Math.round(a)-clock)&255],cross:sine[(Math.round(b)-clock*2)&255]};
}
function bake(a:number,b:number):Tile{
 const base=document.createElement('canvas');base.width=base.height=N;
 const ctx=base.getContext('2d')!,image=ctx.createImageData(N,N),out=new Uint32Array(image.data.buffer);
 warmOcean();const x0=a*S,y0=b*S,{bed:field,wave:waveGrid}=fieldAt(a,b);
 // Coherent distance field; pixel grain and the animated wave are resolved at full art resolution.
 const ix:number[]=[],dist:number[]=[],phase:number[]=[],approach:number[]=[],cross:number[]=[];
 for(let j=0;j<N;j++){
  const y=y0+(j+.5)*STEP,fj=(j+.5)*STEP/CELL,j0=Math.floor(fj),vf=fj-j0;
  for(let i=0;i<N;i++){
   const k=i+j*N,x=x0+(i+.5)*STEP,fi=(i+.5)*STEP/CELL,i0=Math.floor(fi),u=fi-i0,o=i0+j0*G;
   const d=mix(mix(field[o],field[o+1],u),mix(field[o+G],field[o+G+1],u),vf);
   const h=hash(a*N+i,b*N+j),rough=noise(x/13,y/8),broad=noise(x/45,y/27);
   const wav=d+edgeGrit(d,rough,broad);
   if(wav>=0){
    const dunes=Math.round((rough*.31+broad*.46+noise(x*.023+y*.008,y*.065)*.23-.5)*8)*3.2;
    const grit=dunes+(h-.5)*8+(h<.024?-17:h>.93?10:0);
    const high=smooth(2,52,wav+6*broad);
    const swamp=biome(x,y,2220,2890,710,460),ridge=biome(x,y,3730,1460,1280,790);
    if(swamp>.07&&wav>36){out[k]=shade(0xf3e7bc,rough*.6+broad*.4>.54?0x9ac269:0x79a264,swamp*smooth(22,86,wav),grit,1.1);}
    else if(ridge>.04&&wav>32){out[k]=shade(0xffedc4,broad>.57?0xbcbb86:0xaeb08c,ridge*smooth(26,86,wav),grit,1.12);}
    else out[k]=shade(sandWet,sandLight,high,grit,1.3);
   }else{
    const dep=-wav+(broad-.5)*14;
    const wave=Math.sin(wav*.132+x*.017+(rough-.5)*.8)*.62+Math.sin(wav*.09-x*.025)*.38;
    const cx=(a*N+i)+Math.round(wave*2),cy=(b*N+j)+Math.round(Math.sin(x*.038)*1.8);
    const caustic=(net[texel(cx,cy)]+.35*net[texel(cx+32,cy-19)])/255*(1-smooth(24,130,dep));
    const glint=noise(x*.11,y*.53)> .79 && wave>.12 ? 22 : 0;
    const shine=Math.round((wave*.44+(rough-.5)*.55)*5)*2.6+(h-.5)*6+caustic*32+glint;
    if(dep<28)out[k]=shade(0xb3efd9,0x68dfca,smooth(0,28,dep),shine);
    else if(dep<77)out[k]=shade(0x68dfca,0x32b5c3,smooth(28,77,dep),shine);
    else out[k]=shade(0x32b5c3,0x367aa8,smooth(77,170,dep),shine+2*Math.sin(y*.13+rough*3));
   }
   if(wav<20&&(wav>-119||h>.56&&rough>.60&&Math.sin(y*.32+x*.044+rough*3)>.31)){
     const dx=mix(waveGrid[o+1]-waveGrid[o],waveGrid[o+G+1]-waveGrid[o+G],vf);
     const dy=mix(waveGrid[o+G]-waveGrid[o],waveGrid[o+G+1]-waveGrid[o+1],u),inv=1/Math.max(1,Math.hypot(dx,dy));
     const dPhase=mix(mix(waveGrid[o],waveGrid[o+1],u),mix(waveGrid[o+G],waveGrid[o+G+1],u),vf);
     const [primary,secondary]=refraction(dPhase,x,y,dx*inv,dy*inv);
     ix.push(k);dist.push(wav);phase.push(surfPhase(x,y,rough));approach.push(Math.round(primary)&255);cross.push(Math.round(secondary)&255);
   }
  }
 }
 ctx.putImageData(image,0,0);
 // Mineral chips, shell fragments and five-point sea stars, drawn once in pixel space.
 for(let n=0;n<27;n++){
  const i=Math.floor(hash(a*7+n,b*3+12)*N),j=Math.floor(hash(a*3+7,b*5+n)*N);
  const d=field[Math.min(G-1,Math.floor(j*STEP/CELL))*G+Math.min(G-1,Math.floor(i*STEP/CELL))];
  if(d<6)continue;
  const z=hash(a*11+n,b*13-24);
  ctx.fillStyle='#be9b75';ctx.fillRect(i,j+1,2+Math.floor(z*2),1);
  if(z>.94&&d<125){ctx.fillStyle='#da814c';ctx.fillRect(i-3,j,7,1);ctx.fillRect(i,j-3,1,6);ctx.fillRect(i-2,j+2,1,1);ctx.fillRect(i+2,j+2,1,1);ctx.fillStyle='#ffbb6c';ctx.fillRect(i-2,j,5,1);ctx.fillRect(i,j-2,1,3);ctx.fillStyle='#ffe8a0';ctx.fillRect(i,j,1,1);}
  else if(z>.77){ctx.fillStyle='#c89189';ctx.fillRect(i,j,3,2);ctx.fillStyle='#efd2ab';ctx.fillRect(i+1,j-1,2,2);ctx.fillStyle='#fff9dd';ctx.fillRect(i,j,1,1);}
  else {ctx.fillStyle='#fff9df';ctx.fillRect(i,j,2,1);}
 }
 const tile:Tile={base,id:key(a,b),ox:a*N,oy:b*N,idx:Uint16Array.from(ix),dist:Float32Array.from(dist),phase:Uint8Array.from(phase),approach:Uint8Array.from(approach),cross:Uint8Array.from(cross)};
 return tile;
}
const masks=new Map<number,HTMLCanvasElement>();
// Keep an immutable image for each visible tide phase. Overdrawing an atlas that
// the GPU is still sampling can force a synchronous mobile GPU readback.
function foam(tile:Tile,beat:number){
 const kf=tile.id*BEATS+beat;let sheet=masks.get(kf);if(sheet)return sheet;
 sheet=document.createElement('canvas');sheet.width=sheet.height=N;
 const ctx=sheet.getContext('2d')!,im=ctx.createImageData(N,N),out=new Uint32Array(im.data.buffer);
 const clock=beat*8;
 for(let i=0;i<tile.idx.length;i++){
  const k=tile.idx[i],ph=tile.phase[i],level=tile.dist[i],wave=level+surge(clock,ph);
  const energy=sine[(tile.approach[i]-clock)&255],cross=sine[(tile.cross[i]-clock*2)&255];
  const px=tile.ox+k%N,py=tile.oy+Math.floor(k/N),grain=lace[texel(px+(beat>>2),py-beat)]/255;
  const edge=2.3+energy*.73+cross*.40+(grain-.48)*3.3;
  let v=0;
  if(Math.abs(wave)<edge)v=grain>.34?0xffeffff8:0xbce6f9e3;
  else if(wave<0&&wave>-9&&grain>mix(.24,.52,clamp(-wave/8)))v=grain>.67?0xcff3fff5:0x98ddffee;
  else if(wave<0&&level>0)v=0xacd8deb0; // the transparent advancing tongue
  else if(wave>0&&level>-3){const damp=ebbDamp(level,beat,ph);if(damp>.04)v=(Math.round(damp*(43+grain*26))<<24)|0x698d93;}
  else if(wave<-6&&level>-114){
   const dep=-wave, crest=energy*.77+cross*.23;
   if(dep<87&&crest>.69&&grain>.33+(dep/120)*.18){
    // Shoaling white tops trail the following dark troughs; leave gaps
    // around the crossing nodes and strip the foam over deeper water.
    v=crest>.86&&grain>.49&&dep<63?0xc5f4fff8:0x77edffdf;
   }else if(dep<100&&energy<-.68&&grain>.40)v=0x27558d2b;
   else if(dep<96&&net[texel(px+Math.round(energy*2)+(beat>>2),py+Math.round(cross*2)+(beat>>1))]>146)v=0x39f7ffe6;
   else if(energy>.54&&grain>.75)v=0x73f8fbdb;
  }else if(wave<-52&&energy>.72&&grain>.60)v=0x65e6edbb;
  out[k]=v;
 }
 ctx.putImageData(im,0,0);masks.set(kf,sheet);if(masks.size>224)masks.delete(masks.keys().next().value!);
 return sheet;
}
export function paintCoast(c:C,v:View,t:number){
 const a0=Math.floor(v.left/S),b0=Math.floor(v.top/S),a1=Math.floor(v.right/S),b1=Math.floor(v.bottom/S);
 const beat=coastBeat(t),m=c.getTransform(),axis=m.b===0&&m.c===0&&m.a>0&&m.d>0;
 // Independently transformed images can each lose half a device pixel at
 // a fractional seam; snap each *shared* edge once in backing-store space.
 c.save();
 if(axis)c.setTransform(1,0,0,1,0,0);
 const edgeX=(a:number)=>axis?Math.round(a*S*m.a+m.e):a*S;
 const edgeY=(b:number)=>axis?Math.round(b*S*m.d+m.f):b*S;
 for(let b=b0;b<=b1;b++){const y=edgeY(b),h=edgeY(b+1)-y;
  for(let a=a0;a<=a1;a++){
   const x=edgeX(a),w=edgeX(a+1)-x,id=key(a,b);
   let q=cache.get(id);if(!q){q=bake(a,b);cache.set(id,q);if(cache.size>104)cache.delete(cache.keys().next().value!);}
   c.drawImage(q.base,x,y,w,h);if(q.idx.length)c.drawImage(foam(q,beat),x,y,w,h);
  }
 }
 c.restore();
}
// Palm-frond and umbrella shadows are silhouettes stamped beneath the foliage.
// One tiny mask per tree variant, not hundreds of individual leaf draws per frame.
const shadeCache=new Map<number,HTMLCanvasElement>();
export function palmShadow(c:C,variant:number,umbrella=false){
 const id=umbrella?9:variant%6;
 let mask=shadeCache.get(id);
 if(!mask){
  mask=document.createElement('canvas');mask.width=124;mask.height=57;
  const g=mask.getContext('2d')!,cx=id===9?72:id%2?83:59,cy=30;
  g.fillStyle='#8358433a';
  if(umbrella||id>=4){g.beginPath();g.ellipse(cx,cy,umbrella?33:24,umbrella?12:9,-.08,0,2*Math.PI);g.fill();}
  else for(let j=0;j<12;j++){const a=j*Math.PI/6+.19,r=25+7*hash(id,j),dx=Math.cos(a),dy=Math.sin(a)*.5;
   for(let i=0;i<r;i+=2){const f=i/r,u=cx+i*dx,v=cy+i*dy+f*f*3,w=Math.sin(f*Math.PI)*5;
    g.fillRect(Math.round(u-w/2),Math.round(v-1.5),Math.max(1,w),2+Math.round(w*.4));}}
  g.strokeStyle='#80584245';g.lineWidth=4;g.beginPath();g.moveTo(44,14);g.quadraticCurveTo(51,25,cx,cy);g.stroke();shadeCache.set(id,mask);
 }
 c.drawImage(mask,-44,-14);
}
// Port timetable (same existing interaction point): a real-looking sundried
// signboard, enamel gull, paper timetable, striped trim, and tide notch.
let sign:HTMLCanvasElement|undefined;
export function landingBoard(c:C){
 if(!sign){sign=document.createElement('canvas');sign.width=46;sign.height=46;
 const g=sign.getContext('2d')!,box=(col:string,x:number,y:number,w:number,h:number)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 box('#6b4c423c',9,40,33,3);box('#4b3b38',9,16,5,26);box('#bd8857',10,17,2,24);box('#503c3b',32,16,5,26);box('#c18b58',33,17,2,25);
 box('#4f403e',4,4,36,26);box('#ac7752',6,6,32,22);box('#d4a778',7,7,30,20);
 box('#29545b',2,2,39,5);box('#347574',4,1,35,3);box('#79b59e',5,1,32,1);
 box('#fff3cb',10,10,23,14);box('#e0c49b',30,21,3,3);box('#2e6570',12,12,10,2);
 for(let j=0;j<3;j++){box('#8d7f68',12,16+j*2,3,1);box('#9b917c',17,16+j*2,11-j,1);}
 box('#ce5f44',6,3,5,2);box('#fff1bd',11,3,5,2);box('#ce5f44',16,3,5,2);box('#fff1bd',21,3,5,2);
 box('#e9cc94',7,25,2,2);box('#e9cc94',35,25,2,2);box('#c55440',10,34,3,2);
 }
 c.drawImage(sign,-23,-43);
}
