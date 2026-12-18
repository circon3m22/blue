// The same warm sand, sea-glass shallows and broken whitecaps as the beach.
// Shore, lagoon and wadeable creeks are sampled from the authoritative geography;
// this is a paint layer, never a new collision map.
import {shore,lagoon,creeks,landAt} from './world-geo.mjs';
import {noise,hash,clamp,mix} from '../lab/math';
type C=CanvasRenderingContext2D;
type View={left:number;top:number;right:number;bottom:number};
const S=192,N=96,STEP=S/N,CELL=16,G=S/CELL+1,range=170;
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
 return Math.min(d,creek);
}
const smooth=(a:number,b:number,x:number)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const color=(r:number,g:number,b:number)=>0xff000000|(clamp(b,0,255)<<16)|(clamp(g,0,255)<<8)|clamp(r,0,255);
function shade(a:number,b:number,f:number,v:number,blue=1){
 return color(mix(a>>16,b>>16,f)+v*.70,mix(a>>8&255,b>>8&255,f)+v,mix(a&255,b&255,f)+v*blue);
}
type Tile={base:HTMLCanvasElement;id:number;idx:Uint16Array;dist:Float32Array;phase:Uint8Array};
// Keep a bounded working set; no retessellation and no whole-screen pixel readbacks.
const cache=new Map<number,Tile>();
const biome=(x:number,y:number,cx:number,cy:number,rx:number,ry:number)=>1-smooth(.35,1,((x-cx)/rx)**2+((y-cy)/ry)**2);
const sandLight=0xfff3cd,sandWet=0xd6c19a;
function bake(a:number,b:number):Tile{
 const base=document.createElement('canvas');base.width=base.height=N;
 const ctx=base.getContext('2d')!,image=ctx.createImageData(N,N),out=new Uint32Array(image.data.buffer);
 const x0=a*S,y0=b*S,field=new Float32Array(G*G),segments=bins.get(key(a,b))??blank;
 // Coherent distance field; pixel grain and the animated wave are resolved at full art resolution.
 for(let j=0;j<G;j++)for(let i=0;i<G;i++)field[j*G+i]=sample(x0+i*CELL,y0+j*CELL,segments);
 const ix:number[]=[],dist:number[]=[],phase:number[]=[];
 for(let j=0;j<N;j++){
  const y=y0+(j+.5)*STEP,fj=(j+.5)*STEP/CELL,j0=Math.floor(fj),vf=fj-j0;
  for(let i=0;i<N;i++){
   const k=i+j*N,x=x0+(i+.5)*STEP,fi=(i+.5)*STEP/CELL,i0=Math.floor(fi),u=fi-i0,o=i0+j0*G;
   const d=mix(mix(field[o],field[o+1],u),mix(field[o+G],field[o+G+1],u),vf);
   const h=hash(a*N+i,b*N+j),rough=noise(x/13,y/8),broad=noise(x/45,y/27);
   const wav=d+(rough-.5)*8+(broad-.5)*12;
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
    const caustic=noise(x*.072+y*.04,y*.20),stria=1-Math.min(1,Math.abs(caustic-.50)*12);
    const glint=noise(x*.11,y*.53)> .79 && wave>.12 ? 22 : 0;
    const shine=Math.round((wave*.44+(rough-.5)*.55)*5)*2.6+(h-.5)*6+stria*stria*(dep<120?20:5)+glint;
    if(dep<28)out[k]=shade(0xb3efd9,0x68dfca,smooth(0,28,dep),shine);
    else if(dep<77)out[k]=shade(0x68dfca,0x32b5c3,smooth(28,77,dep),shine);
    else out[k]=shade(0x32b5c3,0x367aa8,smooth(77,170,dep),shine+2*Math.sin(y*.13+rough*3));
   }
   if(wav<10&&(wav>-55||h>.56&&rough>.60&&Math.sin(y*.32+x*.044+rough*3)>.31)){
     ix.push(k);dist.push(wav);
     phase.push(Math.round(128+Math.sin(x*.021+y*.015)*40+(noise(x/30,y/22)-.5)*39+(rough-.5)*14));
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
 const tile:Tile={base,id:key(a,b),idx:Uint16Array.from(ix),dist:Float32Array.from(dist),phase:Uint8Array.from(phase)};
 return tile;
}
const sine=Float32Array.from({length:256},(_,i)=>Math.sin(Math.PI*i/128));
const masks=new Map<number,HTMLCanvasElement>();
// Keep an immutable image for each visible tide phase. Overdrawing an atlas that
// the GPU is still sampling can force a synchronous mobile GPU readback.
function foam(tile:Tile,beat:number){
 const kf=tile.id*16+beat;let sheet=masks.get(kf);if(sheet)return sheet;
 sheet=document.createElement('canvas');sheet.width=sheet.height=N;
 const ctx=sheet.getContext('2d')!,im=ctx.createImageData(N,N),out=new Uint32Array(im.data.buffer);
 const clock=beat*16;
 for(let i=0;i<tile.idx.length;i++){
  const k=tile.idx[i],ph=tile.phase[i],wave=tile.dist[i]+sine[(clock+ph)&255]*5.7+sine[(clock*2+ph*2)&255]*1.8;
  const gap=sine[(ph*4-clock)&255],foamWidth=2.6+gap*1.35;
  let v=0;
  if(Math.abs(wave)<foamWidth)v=0xffe6fff7;
  else if(wave<0&&wave>-9&&gap>-.62)v=0xabddffee;
  else if(wave<-11&&wave>-32&&Math.abs(wave+20+sine[(clock+ph)&255]*5)<1.9&&gap>-.12)v=0xafedfff5;
  else if(wave<-30&&Math.abs(wave+42+sine[(clock+ph)&255]*5)<1.4&&gap>.45)v=0x77edffdf;
  else if(wave<-52&&gap>.55)v=gap>.985?0x88f8fbdb:0x39e6edbb;
  out[k]=v;
 }
 ctx.putImageData(im,0,0);masks.set(kf,sheet);if(masks.size>224)masks.delete(masks.keys().next().value!);
 return sheet;
}
export function paintCoast(c:C,v:View,t:number){
 const a0=Math.floor(v.left/S),b0=Math.floor(v.top/S),a1=Math.floor(v.right/S),b1=Math.floor(v.bottom/S);
 const beat=Math.floor(t*5.5)&15,m=c.getTransform(),axis=m.b===0&&m.c===0&&m.a>0&&m.d>0;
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
