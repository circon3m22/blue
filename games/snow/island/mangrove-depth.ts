// A blackwater mangrove has a lifted bole: the water and sky show through the
// arches under it. The wind moves the crown, not the ends of the stilt roots.
import {clamp,rng,TAU} from '../lab/math';
type C=CanvasRenderingContext2D;type Point=[number,number];
type Anchor={x?:number;y?:number;v:number};type Rim={x:number;y:number;r:number;z:number;roll:number};
type Stored={base:HTMLCanvasElement;leaves:HTMLCanvasElement;land:HTMLCanvasElement;water:HTMLCanvasElement;pivotX:number;pivotY:number};
const OW=192,OH=153,OX=96,OY=139,SW=214,SH=70,SX=85,SY=26;
const bark=['#332e31','#493a35','#645042','#805a45','#9c704e','#ba8a5c','#d2a872','#e2c289'];
const green=[
 ['#123b39','#184b43','#216152','#2e7760','#439168','#65a96b','#95c477','#c9d88b'],
 ['#123a39','#1c5047','#286851','#3a8057','#539861','#73b267','#a2cc72','#d0df88'],
 ['#193e39','#26564a','#366e52','#48865b','#619d60','#84b363','#b0cd72','#dadc87'],
];
// root extent, crown spread, crown height, drift, split of the main trunks.
const forms=[
 [56,62,69,-8,0],[43,54,83,9,13],[60,66,63,13,16],[42,48,76,-14,0],
 [54,58,77,5,21],[59,63,65,-13,15],[40,48,87,-2,9],[56,66,76,15,0],
];
// x/scale, y/scale, crown-pad radius/scale, foreground rank. These are eight
// silhouettes composed independently; facing does not simply mirror the same tree.
const crownPlan=[
 [[-.71,.15,.78,.39],[-.50,-.04,1.04,.28],[-.28,-.31,1.08,.12],[-.05,-.36,1.06,.12],[.22,-.18,.98,.30],[.46,-.05,1.06,.23],[.70,.15,.85,.39],[-.37,.37,.73,.60],[-.06,.19,1.08,.78],[.26,.33,.87,.70],[.51,.27,.68,.59]],
 [[-.63,.17,.81,.39],[-.44,-.11,1.12,.17],[-.50,-.36,.91,.11],[-.21,-.57,.82,.16],[.09,-.45,1.04,.20],[.29,-.18,.89,.34],[.51,.13,.86,.54],[.38,.29,.88,.84],[.04,.13,1.14,.91],[-.39,.33,.77,.71]],
 [[-.52,.11,.73,.55],[-.28,-.11,1.00,.47],[-.05,-.24,1.05,.28],[.29,-.29,1.16,.22],[.56,-.11,.94,.33],[.82,-.01,.92,.28],[.92,.21,.65,.31],[.59,.37,1.07,.75],[.23,.25,1.02,.66],[-.06,.42,.71,.70]],
 [[-.58,.02,.78,.55],[-.42,-.33,1.14,.20],[-.28,-.57,.95,.12],[-.07,-.46,.88,.25],[.16,-.13,1.09,.49],[.45,-.04,.89,.23],[.66,.25,.81,.35],[.40,.41,.81,.85],[-.15,.22,1.08,.71]],
 [[-.79,.31,.89,.29],[-.59,.07,1.05,.06],[-.41,.03,1.13,.37],[-.21,.36,.83,.62],[.06,-.07,.79,.43],[.19,-.32,1.12,.30],[.42,-.48,.93,.12],[.61,-.19,1.15,.19],[.77,.07,1.0,.41],[.41,.20,.88,.70]],
 [[-.75,.20,.79,.55],[-.58,-.03,.96,.20],[-.36,-.19,1.00,.16],[-.21,.01,1.03,.42],[-.02,.26,.88,.67],[.29,.19,1.08,.63],[.39,-.08,1.04,.51],[.60,-.20,.91,.25],[.79,.02,.96,.30],[.76,.32,.88,.71]],
 [[-.51,.20,.88,.44],[-.36,-.13,1.06,.41],[-.29,-.37,.94,.19],[-.14,-.58,.85,.15],[.09,-.39,.81,.15],[.25,-.17,.98,.43],[.47,.05,.97,.56],[.28,.34,1.13,.69],[-.08,.30,1.11,.70]],
 [[-.75,.09,.92,.45],[-.48,-.17,1.02,.20],[-.19,-.27,1.12,.11],[.02,-.06,.97,.53],[.22,-.39,1.06,.22],[.48,-.22,.93,.36],[.66,-.24,.91,.21],[.83,.07,.87,.56],[.52,.32,1.14,.73],[.15,.49,.93,.73],[-.31,.33,1.13,.75]],
];
const cache=new Map<number,Stored>();
function surface(w:number,h:number,ox:number,oy:number){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d')!;g.translate(ox,oy);g.imageSmoothingEnabled=false;return{c,g};
}
const px=(g:C,col:string,x:number,y:number,w=1,h=1)=>{g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),w,h);};
const bez=(u:number,a:number,b:number,c:number,d:number)=>{const v=1-u;return v*v*(v*a+3*u*b)+u*u*(3*v*c+u*d);};
const interpolate=(u:number,a:Point,b:Point,c:Point,d:Point):Point=>[bez(u,a[0],b[0],c[0],d[0]),bez(u,a[1],b[1],c[1],d[1])];
function wood(g:C,a:Point,b:Point,c:Point,d:Point,start:number,end:number,R:()=>number,front:boolean,rare:boolean){
 const len=Math.max(2,Math.ceil((Math.hypot(d[0]-a[0],d[1]-a[1])+Math.hypot(c[0]-b[0],c[1]-b[1])*.38)*1.6));
 let prev=a;for(let i=0;i<=len;i++){
  const u=i/len,v=Math.min(1,u+.028),[x,y]=interpolate(u,a,b,c,d),[tx,ty]=interpolate(v,a,b,c,d);
  let dx=tx-x,dy=ty-y;if(u===1){dx=x-prev[0];dy=y-prev[1];}prev=[x,y];
  const inv=1/Math.max(.001,Math.hypot(dx,dy)),nx=-dy*inv,ny=dx*inv;
  const w=Math.min(start+2,start*(1-Math.pow(u,.74))+end*Math.pow(u,.74)+(u>.88?0:(R()-.27)*1.2));
  const scar=(i+u*6+Math.sin(u*19+.7)*2)%11;
  for(let j=-Math.round(w);j<=w;j++){
   const d=j/Math.max(w,1),rim=Math.abs(d)>.83;
   const facing=(nx*j+ny*j*.87)/Math.max(1,w);
   let tone=rim?1:facing<-.37?5:facing<.04?4:facing<.46?3:2;
   if(scar<1.10&&!rim)tone--;if(scar>8.5&&facing<-.32)tone++;
   if(front&&u>.55&&rare&&R()>.885&&!rim){px(g,facing<.13?'#849060':'#65734f',x+nx*j,y+ny*j,2,1);continue;}
   if(front&&!rim&&facing<-.32&&R()>.88)tone++;
   if(!front)tone--;if(rim&&R()<.21)tone--;
   px(g,bark[clamp(tone,0,7)],x+nx*j,y+ny*j,1,i%3===0?2:1);
  }
 }
}
function leaf(g:C,x:number,y:number,angle:number,len:number,half:number,p:string[],z:number,bend:number,R:()=>number){
 const ca=Math.cos(angle),sa=Math.sin(angle);
 for(let k=0;k<=len;k++){
  const u=k/len,c=Math.sin(u*Math.PI),bx=x+ca*k-sa*c*bend,by=y+sa*k+ca*c*bend;
  const width=Math.pow(c,.78)*half;const warm=z+(by<y-3?1:0);
  for(let f=-Math.round(width);f<=width;f++){
   const edge=Math.abs(f)>width-.78;const shade=warm+(edge?-1:f*ca<0?1:0)-(u<.22?1:0);
   if(edge&&u>.67&&R()<.23)continue;
   px(g,p[clamp(shade,0,7)],bx-f*sa,by+f*ca,1,1);
  }
  if(k>0&&k<len*.74){
   px(g,p[clamp(warm+(k%4===0?2:0),0,7)],bx,by);if(k%3===1&&half>2)px(g,p[clamp(warm+1,0,7)],bx+sa,by-ca);
  }
 }
}
function rind(g:C,b:Rim,p:string[],layer:number,R:()=>number){
 const rx=b.r,ry=b.r*(.45+b.z*.21);
 // Broken interlaced silhouettes beneath the detailed leaves, not smooth ovals.
 for(let ky=-Math.round(ry);ky<=ry;ky++){
  const yy=ky/ry,rx2=Math.sqrt(1-yy*yy)*rx;
  for(let kx=-Math.round(rx2);kx<=rx2;kx++){
   const h=R(),edge=Math.abs(kx)/Math.max(1,rx2);
   if(edge>.84&&h>.43||yy<-.73&&h>.83)continue;
   const tone=layer+(yy<-.35&&h>.41?1:edge>.73||yy>.55?-1:0);
   px(g,p[clamp(tone,0,7)],b.x+kx,b.y+ky);
  }
 }
}
function grove(v:number):Stored{
 const key=v%8;let old=cache.get(key);if(old)return old;
 const R=rng(9817+key*5197),f=forms[key],span=f[0],wide=f[1],height=f[2],drift=f[3],fork=f[4],p=green[(key+(key>3?1:0))%3];
 const {c:base,g}=surface(OW,OH,OX,OY),{c:leaves,g:cg}=surface(OW,OH,OX,OY),{c:land,g:dg}=surface(SW,SH,SX,SY),{c:water,g:wg}=surface(SW,SH,SX,SY);
 const feet:{to:Point;from:Point;via:Point;down:Point;w:number;near:boolean;split:boolean}[]=[];
 for(let j=0;j<13;j++){
  const a=(j/13)*TAU+.26*(R()-.5),cx=Math.cos(a),cy=Math.sin(a),dist=(.58+R()*.44)*span*(1+cx*drift*.021),fore=cy+.16*cx;
  const from:Point=[drift*.22+(R()-.5)*11,-(23+R()*21)],to:Point=[cx*dist,cy*(.20*span+R()*7)+Math.abs(cx)*R()*4];
  const via:Point=[(from[0]*.36+to[0]*.66)+(R()-.5)*8,from[1]*.73-3-R()*8];
  const down:Point=[(to[0]*(.89+R()*.10)),to[1]-11-R()*10];
  feet.push({from,to,via,down,w:2.1+R()*2,near:fore>.10,split:j%3===0||Math.abs(cx)>.84});
 }
 const print=(e:typeof feet[number])=>{
  wood(g,e.from,e.via,e.down,e.to,e.w,.72,R,e.near,true);
  if(e.split){
   const factor=.64+R()*.15,start=interpolate(factor,e.from,e.via,e.down,e.to),sign=e.to[0]<0?-1:1;
   const end:Point=[e.to[0]+sign*(4+R()*11),e.to[1]+(R()-.03)*6];
   wood(g,start,[start[0]+sign*(7+R()*6),start[1]-3],[end[0]-sign*4,end[1]-9],end,1.52,.38,R,e.near,true);
  }
  if(e.near){px(g,'#504139',e.to[0]-1,e.to[1]+.5,4,1);px(g,'#886748',e.to[0],e.to[1]-.5,2,1);px(g,'#778157',e.to[0]+1,e.to[1]-1.5,2,1);}
 };
 feet.sort((a,b)=>a.to[1]-b.to[1]).filter(x=>!x.near).forEach(print);
 const crownMotionX=drift*.23,crownMotionY=-height*.65,tip:Point=[drift,-height+.3*R()];
 // The center is sinuous rather than a straight palm. On split forms a second
 // vertical stem peels away under the canopy before curling back toward the sun.
 wood(g,[0,-19],[-drift*.43,-32],[drift*.51,-height*.65],tip,7.65-(fork>0?1:.1),2.3,R,true,true);
 if(fork>0){const sign=key%2?1:-1;wood(g,[0,-23],[sign*fork*.28,-height*.65],[drift+sign*fork*1.65,-height*.74],[drift+sign*fork,-height*.96],5.3,1.35,R,true,true);}
 for(let i=0;i<5;i++){const x=(R()-.5)*11,y=-33-R()*20;wood(g,[x,y],[x+2,y-2],[x-3,y-5],[x-5,y-7],2.2,1,R,i%3>0,true);}
 const pods:Rim[]=[];
 let ordinal=0;for(const [xx,yy,rr,rank] of crownPlan[key]){
  const j=ordinal++,side=xx<0?-1:1,x=drift+xx*wide+(R()-.5)*4,y=-height+yy*52+(R()-.5)*3;
  const r=rr*15.3+R()*1.5;
  const begin:Point=[drift*(.46+j*.04)+(key%2&&j%3===0?fork*.25:0),-height*(.54+.014*j)];
  const bendA:Point=[x*.42-side*4,begin[1]-(3+R()*7)],bendB:Point=[x*.84,y+10+R()*7],end:Point=[x,y+r*.24];
  wood(g,begin,bendA,bendB,end,2.1+(j%3)*.65,.45,R,rank>.39,false);
  pods.push({x,y,r,z:rank,roll:R()*TAU});
  if(j%3===0){const nearX=x+side*(4+R()*8),nearY=y-2+R()*6;pods.push({x:nearX,y:nearY,r:r*.53,z:rank+.04,roll:R()*TAU});}
 }
 feet.filter(x=>x.near).forEach(print);
 for(const pod of pods.sort((a,b)=>a.z-b.z)){
  rind(cg,pod,p,1+(pod.z>.4?1:0),R);
  const sprays=26+Math.floor(pod.r*.6);
  for(let i=0;i<sprays;i++){
   const d=Math.sqrt(R()),a=R()*TAU,l=5+R()*8,rx=Math.cos(a)*d*pod.r*.80,ry=Math.sin(a)*d*pod.r*.43;
   const x=pod.x+rx,y=pod.y+ry,spin=(i%2?.9:-.9)*Math.atan2(ry*.8,rx)+pod.roll+(R()-.5)*1.47;
   const sunny=ry<-.4?1:0,dim=rx>pod.r*.43?-1:0,shade=2+sunny+dim+Math.round(R()*2)+(i>sprays*.8?1:0);
   leaf(cg,x,y,spin,l,1.15+R()*1.7,p,shade,(R()-.5)*4,R);
   if(i%11===0&&pod.z>.55&&ry>1){
    const dx=Math.cos(spin)*3,dy=Math.sin(spin)*5;
    leaf(cg,x+dx,y+dy,1.36+(R()-.5)*1.9,6+R()*5,1.35,p,shade,1.1,R);
   }
  }
 }
 // The ground shadows share the architecture: first the slender toes, then a soft
 // broken silhouette carrying the crown's small holes past the trunk (lower right).
 const umbra=['#554d344d','#3a453653','#32574b63'];
 for(const e of feet){
  for(let j=0;j<17;j++){
   const u=j/16,live=interpolate(u,e.from,e.via,e.down,e.to),x=live[0]+Math.abs(live[1]-e.to[1])*.67,y=e.to[1]*u+.19*Math.abs(live[1])*(1-u);
   const w=Math.max(1,Math.round((1-u)*2.1+R()*1.3));px(dg,umbra[0],x,y,w,1);if(j%4!==1)px(wg,umbra[2],x+(j%3===0?1:0),y,w,1);
  }
  px(dg,umbra[1],e.to[0]-3,e.to[1]+.8,7,2);px(wg,umbra[2],e.to[0]-3,e.to[1]+.8,7,1);
  if(e.near){px(wg,'#c7e9bc44',e.to[0]-2,e.to[1]+2.7,5,1);px(wg,'#b2d8ab37',e.to[0]+3,e.to[1]+4,4,1);}
 }
 for(const pod of pods)for(let y=-10;y<12;y++)for(let x=-22;x<23;x++){
  const f=(x/pod.r)**2+(y/(pod.r*.40))**2;
  if(f>1||f>.58&&R()<.37||R()<.13)continue;
  const dx=pod.x*.69+x+Math.abs(pod.y)*.65,dy=pod.z*7+y+Math.abs(pod.y)*.235;
  px(dg,f<.51?'#424b3849':'#5c644238',dx,dy);
  if(R()>.39&&Math.sin(dy*.65+dx*.045)>-.65)px(wg,f<.48?'#255b555c':'#3e756447',dx,dy);
 }
 old={base,leaves,land,water,pivotX:crownMotionX,pivotY:crownMotionY};cache.set(key,old);return old;
}
export function drawMangrove(g:C,p:Anchor,t:number){
 const s=grove(p.v),phase=(p.x??0)*.023+(p.y??0)*.017+p.v*2.35;
 g.drawImage(s.base,-OX,-OY);
 g.save();g.translate(s.pivotX,s.pivotY);
 const wind=Math.sin(t*1.41+phase)*.034+Math.sin(t*2.36+phase*.28)*.013;
 g.transform(1,0,wind,1,0,0);g.drawImage(s.leaves,-OX-s.pivotX,-OY-s.pivotY);g.restore();
}
export function drawMangroveShadow(g:C,p:Anchor,t:number,opacity=1,wet=0){
 if(opacity<.02)return;
 const s=grove(p.v);g.save();const a=g.globalAlpha;wet=clamp(wet);
 // The foliage simulation reserves its last 14% for the rooted stump.
 const canopy=clamp((opacity-.14)/.86),stump=(1-canopy)*Math.min(1,opacity/.14);
 if(canopy>.001){
  if(wet<.99){g.globalAlpha=a*canopy*(1-wet);g.drawImage(s.land,-SX,-SY);}
  if(wet>.01){g.globalAlpha=a*canopy*wet*(.91+.09*Math.sin(t*2.6+(p.x??0)*.12+(p.y??0)*.07));g.drawImage(s.water,-SX,-SY);}
 }
 if(stump>.001){
  g.globalAlpha=a*stump*(.50-wet*.13);const col=wet>.45?'#254747':'#534939';
  px(g,col,-8,0,19,2);px(g,col,-11,2,24,2);px(g,col,-7,4,18,1);
 }
 g.restore();
}
