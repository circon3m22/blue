// The coastal palm is pixel art built from a tapered, round trunk and fronds
// with actual azimuth/depth, not a row of green decals or rescaled beach art.
// Local sprite y is already projected; world.ts owns player/prop depth ordering.
import {clamp,rng,TAU} from '../lab/math';

type C=CanvasRenderingContext2D;
type Palm={v:number;x?:number;y?:number};
type Leaf={a:number;l:number;arch:number;drop:number;wid:number;rough:number};
type Dot={x:number;y:number;z:number};
type Tile={im:HTMLCanvasElement;ox:number;oy:number};
type PalmStyle={h:number;lean:number;kick:number;rank:Leaf[];seed:number};
type Sheets={body:Tile;crowns:Map<number,Tile>;dry:Tile;wet:Tile;style:PalmStyle};
const {sin,cos,hypot,round,floor,PI}=Math;
const roots=['#442b30','#66402f','#895333','#ab693d','#cf884b','#e9a963','#f5cd87'];
const frondColors=['#173e37','#2a5b43','#448047','#5d9a41','#7caf48','#a3c657','#c5d663','#e0e480'];
const leafPixels=(c:C,col:string,x:number,y:number,d=1)=>{c.fillStyle=col;c.fillRect(round(x)-floor(d*.5),round(y)-floor(d*.5),d,d);};
function run(c:C,col:string,x:number,y:number,z:number,w:number,size=1){
 const n=Math.max(1,Math.ceil(Math.max(Math.abs(z-x),Math.abs(w-y))));
 c.fillStyle=col;for(let i=0;i<=n;i++)c.fillRect(round(x+(z-x)*i/n),round(y+(w-y)*i/n),size,size);
}
function spot(c:C,col:string,x:number,y:number,rx:number,ry:number){
 c.fillStyle=col;
 for(let j=-floor(ry);j<=ry;j++){const h=round(rx*Math.sqrt(1-(j/(ry+.4))**2));c.fillRect(round(x)-h,round(y+j),h*2+1,1);}
}
function sheet(w:number,h:number,ox:number,oy:number,paint:(c:C)=>void){
 const im=document.createElement('canvas');im.width=w;im.height=h;
 const c=im.getContext('2d')!;c.translate(ox,oy);c.imageSmoothingEnabled=false;paint(c);
 return {im,ox,oy};
}
const draw=(c:C,s:Tile)=>c.drawImage(s.im,-s.ox,-s.oy);
function form(k:number):PalmStyle{
 const seed=917+k*1177,r=rng(seed);
 const h=[74,82,72,88,67,81][k],lean=[-26,25,-20,26,-17,19][k];
 const order=[-.23,.25,.79,1.71,2.38,2.98,3.54,4.14,4.82,5.64];
 const baseTurn=[-.18,.35,.10,.55,.12,-.33][k]+(r()-.5)*.51;
 const rank=order.map((a,i)=>({
  a:a+baseTurn+(r()-.5)*.32,l:36+r()*18+(i===0||i===5?4:0),
  arch:9+r()*12+(k===1||k===3?4:0),drop:10+r()*18+(i===2||i===4?8:0)+(k===2?4:0),wid:10+r()*5,rough:r()
 })).sort((a,b)=>sin(a.a)-sin(b.a));
 return {h,lean,kick:6+r()*3,rank,seed};
}
const trunk=(s:PalmStyle,u:number)=>s.lean*(u*u*.94+u*.06)-Math.sign(s.lean)*sin(u*PI)*s.kick;
function bark(c:C,s:PalmStyle){
 const r=rng(s.seed),h=s.h;
 // Roots enter the ground before the trunk overlaps them; warm rims and dark
 // undersides at the curve keep the cylinder round even down at 1×.
 for(let j=0;j<7;j++){
  const side=j%2?1:-1,x=side*(8+r()*7),y=1+r()*4,st=(1+r()*3)*side;
  run(c,roots[0],st,-8,x,y,2);run(c,roots[1],st,-8,x,y-1,2);
  if(side<0||j%3===0)run(c,roots[3],st-1,-9,x-1,y-2);
 }
 for(let i=0;i<=h;i++){
  const u=i/h,x=round(trunk(s,u)),width=5.1-2.6*u+3.7*Math.exp(-i*.26)+1.2*Math.exp((u-1)*15),w=round(width);
  for(let j=-w;j<=w;j++){
   const off=j/width,curve=Math.sqrt(Math.max(0,1-off*off));
   const ridge=(i+curve*2.7+off*.9+sin(i*.28)*.43+r()*.70)%7.3;
   const band=ridge<1.12?-1.35:ridge<2.2?1.12:ridge>6.35?-.35:0;
   const shade=off<-.99?1:off>.96?0:round(2.12+2.7*curve-1.42*off+band+(r()-.5)*1.13);
   leafPixels(c,roots[clamp(shade,0,6)],x+j,-i);
   if(i%7===2&&curve>.4&&r()<.12)leafPixels(c,'#f3bb76',x+j,-i);
  }
  if(i%9===2&&u>.15&&u<.72)leafPixels(c,'#77644a',x+w-1,-i);
 }
 for(let j=0;j<7;j++){
  const x=s.lean+(r()-.5)*19,y=-h-4+r()*16;
  run(c,roots[0],s.lean,-h+6,x,y,2);run(c,roots[j%3+2],s.lean-1,-h+4,x-1,y-1);
 }
}
function blade(f:Leaf,t:number,a:number,sway:number):Dot{
 const dx=cos(a),dy=sin(a),r=f.l*t;
 return {x:dx*r-sin(a)*t*t*sway*1.35,y:dy*r+cos(a)*sway*t*t,
  z:sin(t*PI*.96)*f.arch-t*t*t*f.drop};
}
const screen=(o:Dot)=>({x:o.x,y:o.y*.45-o.z});
function bladeLeaf(c:C,o:Dot,a:number,len:number,long:number,side:number,shade:number,detail:number){
 const px=-sin(a),py=cos(a),dx=cos(a),dy=sin(a),a0=screen(o);
 const tip=screen({x:o.x+px*len*side+dx*long,y:o.y+py*len*side+dy*long,z:o.z-(1.2+len*.24)});
 const midX=a0.x+(tip.x-a0.x)*.59,midY=a0.y+(tip.y-a0.y)*.52-1.15;
 const col=(d:number)=>frondColors[clamp(shade+d,0,7)];
 run(c,col(-1),a0.x,a0.y+1,midX,midY+1,3);
 run(c,col(0),a0.x,a0.y,midX,midY,2);
 run(c,col(0),midX,midY,tip.x,tip.y,2);
 run(c,col(1),midX,midY-1,tip.x,tip.y-1);
 if(detail>.40)run(c,col(2),a0.x+1,a0.y-1,midX,midY-1);
 if(detail>.73)leafPixels(c,col(2),tip.x,tip.y);
}
function frond(c:C,f:Leaf,t:number,seed:number){
 const swing=sin(t+f.a*1.86),a=f.a+swing*.052,near=sin(f.a),d=cos(f.a),r=rng(seed);
 const rk=near>.32?4:near<-.46?1:3;
 for(let i=13;i>=1;i--){
  const u=.085+i*.064,o=blade(f,u,a,swing*1.9);
  const w=(2.8+sin(u*PI)**.78*f.wid)*(1-u*.48);
  for(const side of [-1,1]){
   const len=w*(.69+r()*.42),shade=rk+((i%3===0&&d<.4)?1:0)+(side*near>.1?1:0)-(i<4?1:0);
   bladeLeaf(c,o,a,len,2.4+u*5,side,shade,r());
  }
 }
 for(let i=0;i<24;i++){
  const u=i/24,p=screen(blade(f,u,a,swing*1.9)),q=screen(blade(f,u+1/24,a,swing*1.9));
  run(c,frondColors[near<-.34?3:4],p.x,p.y,q.x,q.y,i<13?2:1);
  if(i>2&&i%3===0)leafPixels(c,frondColors[near<-.34?4:5],p.x,p.y-1);
 }
}
function fruit(c:C,k:number){
 const nuts=k===1||k===4?[[0,5,4],[-5,2,4],[5,4,4],[1,1,5],[2,9,3]]:[[-6,3,4],[5,2,4],[0,6,5],[-3,9,3],[7,7,3]];
 for(let j=0;j<nuts.length;j++){
  const [x,y,r]=nuts[j];
  spot(c,'#45312f',x,y,r,r*.79);spot(c,'#785039',x,y-1,r-1,r*.72);
  spot(c,j%3===1?'#a5823d':'#aa6a42',x-.75,y-2,r-1.55,r*.57);
  spot(c,j%3===1?'#bd9c4d':'#d18b4f',x-1.4,y-2.9,r*.44,r*.36);
  leafPixels(c,'#f1bb63',x-1.4,y-3.5);leafPixels(c,'#694633',x+2,y+2);
 }
}
function crown(s:PalmStyle,k:number,frame:number){
 return sheet(200,158,100,136,c=>{
  c.translate(s.lean,-s.h);
  const a=frame/8*TAU;
  for(let j=0;j<s.rank.length;j++){
   if(j===9){
    spot(c,'#31492f',0,1,11,7);spot(c,'#67533a',0,4,8,7);spot(c,'#858036',-2,-1,7,5);
    c.save();c.translate(-1,4);fruit(c,k);c.restore();
   }
   frond(c,s.rank[j],a,s.seed*(j+5));
  }
  // Standing spears and individual bright tips emphasize the joined crown,
  // while small shaded fruit stays legible below the forward fronds.
  const wind=sin(a+.3);
  run(c,'#5e8d42',-2,-1,2+wind*1.6,-14,2);run(c,'#a8c85b',-1,-3,3+wind*1.6,-15);
  leafPixels(c,'#c7d86d',3+wind*1.6,-15);
 });
}
const Lx=.56,Ly=.30;
function cast(s:PalmStyle,col:string){
 return sheet(258,124,83,44,c=>{
  // Ground/light projection uses the same rachis paths rather than unrelated
  // ovals; the light travels consistently down and right for all specimens.
  for(let i=3;i<=s.h;i++){
   const u=i/s.h,x=trunk(s,u)+i*Lx,y=i*Ly;
   spot(c,col,x,y,3.8-.6*u,1.4+u*.5);
  }
  for(const f of s.rank){
   for(let i=0;i<=25;i++){
    const t=i/25,p=blade(f,t,f.a,0),z=s.h+p.z,x=s.lean+p.x+z*Lx,y=p.y*.56+z*Ly;
    const w=2.4+sin(t*PI)*f.wid*.63;
    spot(c,col,x,y,w*.72,1.3+w*.30);
    if(i>3&&i%3===0){
     const n=sin(f.a)*w*.67,v=cos(f.a)*w*.36;
     run(c,col,x,y,x+n,y-v);run(c,col,x,y,x-n,y+v);
    }
   }
  }
 });
}
const sheets=new Map<number,Sheets>();
function get(v:number){
 const k=((v%6)+6)%6;let a=sheets.get(k);
 if(!a){
  const style=form(k);
  a={style,body:sheet(86,120,43,105,c=>bark(c,style)),crowns:new Map(),dry:cast(style,'#65432e'),wet:cast(style,'#155559')};
  sheets.set(k,a);
 }
 return {k,a};
}
export function drawKordaPalm(c:C,p:Palm,time:number,part:'all'|'trunk'|'crown'='all'){
 const {k,a}=get(p.v);
 if(part!=='crown')draw(c,a.body);
 if(part!=='trunk'){
  const wind=time*2.25+(p.x??0)*.023+(p.y??0)*.011+k*.81;
  const phase=((round(wind)%8)+8)%8;
  let leaves=a.crowns.get(phase);if(!leaves){leaves=crown(a.style,k,phase);a.crowns.set(phase,leaves);}
  draw(c,leaves);
 }
}
export function drawKordaPalmShadow(c:C,p:Palm,_time:number,opacity=1,wet=0){
 if(opacity<=0)return;const {a}=get(p.v),visible=clamp((opacity-.14)/.86),water=clamp(wet);
 c.save();const alpha=c.globalAlpha;
 if(visible>.001){c.globalAlpha=alpha*visible*(.22-.13*water);draw(c,a.dry);if(water>.01){c.globalAlpha=alpha*visible*water*.19;draw(c,a.wet);}}
 c.globalAlpha=alpha*opacity*.28;spot(c,water>.38?'#25504b':'#694b37',1,2,14,4);
 c.globalAlpha=alpha*opacity*.18;spot(c,water>.38?'#194742':'#63442e',0,1,8,2);
 c.restore();
}
