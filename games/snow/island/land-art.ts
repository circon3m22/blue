// Korda's ground is painted at the same two-world-unit pixel pitch as the shore.
// This layer is transparent outside a footprint: water and dry beach keep their own grain.
import {routes,routeOpen,landAt,creekAt,districtAt,hash} from './world-geo.mjs';
import {noise,rng} from '../lab/math';
type C=CanvasRenderingContext2D;type View={left:number;right:number;top:number;bottom:number};
const SIZE=192,N=96,PX=SIZE/N;
const decks=[[1210,3160,440,187],[1295,3130,140,56],[1390,3025,192,87],[2705,2220,112,122],[2975,2325,120,98],
 [4415,965,170,160],[5450,3460,116,76],[5270,3775,225,55],[5450,3900,112,85],[5050,4015,120,52],[5615,3960,161,70]];
// Index the two static path networks once. Each cache key includes only the gates in that tile.
type Seg={ax:number;ay:number;dx:number;dy:number;len:number;ofs:number;id:number;ri:number;width:number;bridge:boolean};
const bins=new Map<number,Seg[]>(),tileId=(a:number,b:number)=>(a+32)*128+b+32;
for(let r=0;r<routes.length;r++){
 const road=routes[r];let ofs=0;
 for(let j=1;j<road.pts.length;j++){
  const [ax,ay]=road.pts[j-1],[bx,by]=road.pts[j],len=Math.hypot(bx-ax,by-ay),pad=road.width*.5+14;
  const seg={ax,ay,dx:(bx-ax)/len,dy:(by-ay)/len,len,ofs,id:r*37+j,ri:r,width:road.width,bridge:road.kind==='bridge'};ofs+=len;
  for(let b=Math.floor((Math.min(ay,by)-pad)/SIZE);b<=Math.floor((Math.max(ay,by)+pad)/SIZE);b++)for(let a=Math.floor((Math.min(ax,bx)-pad)/SIZE);a<=Math.floor((Math.max(ax,bx)+pad)/SIZE);a++){
   const k=tileId(a,b),l=bins.get(k);if(l)l.push(seg);else bins.set(k,[seg]);
  }
 }
}
const toABGR=(rgb:number,alpha=255)=>(alpha<<24)|((rgb&255)<<16)|(rgb&0xff00)|((rgb>>>16)&255);
const pal=(...rgb:number[])=>rgb.map(k=>toABGR(k));
// Boards age differently in brine, in deep shade, at the market and on the lighthouse promontory.
const plankPal=[pal(0x58433c,0x765540,0x936a4e,0xb1845b,0xc99c6b,0xdfb57b,0xf3ce91),
 pal(0x394b48,0x536052,0x75765e,0x928769,0xb2a483,0xcebb93,0xe3ce9e),
 pal(0x543d3b,0x745143,0x996953,0xb8805e,0xcd9871,0xe1b485,0xf7d3a0)];
const weatheredPaint=pal(0x415853,0x597369,0x77968a,0x8cad9c,0xa9c6a9,0xc0d5b5,0xdeddb9);
const iron=toABGR(0x584d46),ironGlint=toABGR(0xc9ae88),grainDark=toABGR(0x725440);
const rem=(n:number,p:number)=>((n%p)+p)%p;
function wood(out:Uint32Array,k:number,across:number,along:number,angleId:number,zone:number,w:number,seed:number,endFace=false){
 // A plank is a whole piece of wood, never a texture rectangle tiled over a road:
 // each board has its own pitch, grain flow, ridged ends, knots and peg pattern.
 const row=Math.floor(along/12),ym=rem(along,12),r=hash(row,angleId,3),p=plankPal[zone],dist=w/2-Math.abs(across);
 const deep=dist<1.6+r*1.7;
 if(dist<-.5){if(dist>-3)out[k]=toABGR(0x5d503e,150);return;}
 const long=across+w/2,place=rem(long+r*67,88),board=Math.floor((long+r*67)/88);
 const h=hash(row,angleId+board*11,0),grit=hash(long|0,along|0,seed);
 const seam=ym>10.9||ym<.5;
 if(endFace){out[k]=p[clamped((seam?1:2)+(ym>8?-1:0)+(grit>.89?1:0),0,3)];return;}
 if(seam){out[k]=p[1+(h>.64?1:0)];return;}
 let v=3+(h>.79?1:h<.27?-1:0);
 const wave=Math.sin(long*.055+r*15)*1.5+Math.sin(long*.119+row)*.42;
 const knotX=48+24*h,kn=place-knotX,ky=ym-6.3,eye=kn*kn*.071+ky*ky;
 const line=Math.abs(ym-(3.7+wave));
 if(line<.63&&place<74&&grit>.11)v--;
 if(Math.abs(ym-(7.6+wave*.58))<.58&&grit>.37)v++;
 if(h>.42&&eye<12&&eye>6)v--;if(h>.42&&eye<2.8)v--;
 if(place<=1.8)v-=2;
 if((place<6||place>82)&&ym>4&&ym<6.4){out[k]=ym<4.8?ironGlint:iron;return;}
 if(ym<2.35)v++;if(ym>9.2||deep)v--;if(grit<.020)v--;else if(grit>.98)v++;
 const tone=clamped(v,0,6);
 // Once-painted old planks sit intermittently among bare wood, not regular stripes.
 const salvage=angleId>=44&&(angleId===44||angleId===50||angleId===51)&&h>.80&&noise(long*.15,along*.32)>.40&&place>3;
 out[k]=salvage?weatheredPaint[tone]:p[tone];
}
const clamped=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
const trailCol=[[0xce995d,0xc49b6a,0xffe6af,0xe7bd85],[0x836b49,0x9b8659,0xc7bc89,0xb79962],[0xb19268,0xae9471,0xe4c99c,0xc8ae82]];
function trail(out:Uint32Array,k:number,x:number,y:number,d:number,u:number,width:number,ri:number,seg:number,tag:number,straight:number){
 const rough=noise(x*.105,y*.093),broad=noise(x*.019+ri*8,y*.018),gran=hash(x|0,y|0,15),half=width*.5;
 const edge=half-Math.abs(d)+(broad-.5)*12+(rough-.5)*5;if(edge<0)return;
 const p=trailCol[tag],n=Math.cos(u*.025+seg*.73)*1.4+(broad-.5)*5,lane=Math.abs(Math.abs(d+n)-width*.228);
 const str=Math.sin(u*.15+d*.033+(rough-.5)*1.8);
 // Loose shoulders feather into the native sand. Between the two worn tracks small
 // flecks, ledges and cobbles survive; the ridge exposes transverse limestone.
 let color=p[0],alpha=(tag===1?73:tag===2?85:55)+(broad-.5)*42+(rough-.5)*26;
 if(lane<3.6+broad*1.1&&straight>.17){color=p[1];alpha+=21*straight;if(lane<1.45&&str>.58)alpha+=24*straight;}
 else if(lane<6.6&&straight>.38){color=p[2];alpha=(69+rough*36)*straight+(1-straight)*alpha;}else if(Math.abs(d)<width*.13&&rough>.57){color=p[2];alpha=78;}
 if(edge<9){alpha*=clamped(edge/9,0,1)*(.5+rough*.5);}
 if(tag===2&&lane>6&&Math.abs(Math.sin(y*.08+x*.016+noise(x*.023,y*.017)*5.5))<.12&&broad>.54){color=p[1];alpha+=62;}
 if(gran<.031&&edge>2.5){color=gran<.014?p[1]:p[2];alpha+=50;}
 out[k]=toABGR(color,clamped(Math.round(alpha),0,222));
}
const cover=(b:number)=>b>=0&&b<N;
function box(out:Uint32Array,x:number,y:number,w:number,h:number,col:number){x=Math.floor(x);y=Math.floor(y);for(let j=y;j<y+h;j++)if(cover(j))for(let i=x;i<x+w;i++)if(cover(i))out[j*N+i]=col;}
function habitats(out:Uint32Array,a:number,b:number){
 // Address each rosette or sediment ribbon globally. Adjacent chunks therefore share
 // exactly the same shape. Never paint banks across a creek or into the lagoon.
 const x0=a*SIZE,y0=b*SIZE;
 for(let gy=Math.floor((y0-55)/76);gy<=Math.floor((y0+SIZE+55)/76);gy++)for(let gx=Math.floor((x0-66)/76);gx<=Math.floor((x0+SIZE+66)/76);gx++){
  const h=hash(gx,gy,744),v=hash(gx,gy,745),wx=(gx+.15+.7*h)*76,wy=(gy+.15+.7*v)*76;
  if(!landAt(wx,wy)||creekAt(wx,wy))continue;
  const bi=districtAt(wx,wy),ridge=bi==='ridge'||bi==='lighthouse'||bi==='sluice',wet=bi==='mangroves',salt=bi==='shoal';
  if(h>(ridge?.77:wet?.83:salt?.46:.49))continue;
  const R=rng(((gx+39)*1823+(gy+7)*487)|0),sx=(wx-x0)/PX,sy=(wy-y0)/PX;
  // No coloured carpets: low sediment lenses use the sand as their negative space.
  const count=ridge?3+Math.floor(R()*4):wet?10+Math.floor(R()*14):3+Math.floor(R()*6);
  for(let i=0;i<count;i++){
   const x=sx+(R()-.5)*(ridge?36:24),y=sy+(R()-.5)*14,ix=Math.floor(x),iy=Math.floor(y),xx=x0+ix*PX,yy=y0+iy*PX;
   if(!landAt(xx,yy)||creekAt(xx,yy))continue;
   if(ridge){ // Sunlit limestone lip, exposed strata, lichen and a splinter below.
    const w=2+Math.floor(R()*7),hr=1+Math.floor(R()*2),z=R();
    box(out,x,y+1,w+1,hr,toABGR(z>.43?0x998e6e:0x9b876d,142));box(out,x-1,y,w,hr,toABGR(z>.43?0xd4c59b:0xc2b283,228));
    box(out,x,y-1,Math.max(1,w-2),1,toABGR(0xf6e6b9,230));if(z>.66)box(out,x-2,y+2,2,1,toABGR(0x889064,180));
   }else if(wet){ // Bronze leaf litter and paired blades with cool, damp under-shadows.
    const z=R(),w=2+Math.floor(R()*3);box(out,x+1,y+1,w,1,toABGR(0x73684b,125));
    box(out,x,y,w,1,toABGR(z>.4?0x9e9c54:0xbb955e,211));box(out,x+(z>.5?0:1),y-1,2,1,toABGR(z>.4?0xc2c86e:0xdec685,215));
   }else{ // Dune grass, small shells and coral chips, grouped as wrack after a wave.
    const z=R();if(z>.61){box(out,x,y,2,1,toABGR(salt?0xb7af8d:0xb8a276,195));box(out,x-1,y-1,3,1,toABGR(0xffefd0,230));}
    else{box(out,x,y,1,1,toABGR(0x937e57,167));box(out,x-1,y-1,1,1,toABGR(0xb7a458,188));if(z<.21)box(out,x,y-2,1,2,toABGR(0xab985e,216));}
   }
  }
 }
}
// The working wharf was built piecemeal. At the lighthouse there is a small porch,
// an overgrown mason's apron and three stairs, not a 170×160 timber rectangle.
function apron(x:number,y:number){return ((x-87)/72)**2+((y-77)/47)**2<1+.065*Math.sin(x*.068)-.09*Math.sin(y*.076)&&y>36;}
function deckEdge(j:number,x:number,w:number,h:number){
 if(j===0)return h-(x<79?42:x>366?60:x>238&&x<304?36:x>76&&x<119?12:0);
 if(j===5)return x<12||x>w-10?0:x<30||x>w-32?29:x>68&&x<114?68:41;
 const corner=x<w*.12||x>w*.90;return h-(corner?Math.min(17,h*.21):0)-((j===7||j===9)&&x>w*.48&&x<w*.62?11:0);
}
const mossStone=pal(0x8b8068,0x9a8d70,0xb0a385,0xbfb396,0xcfc1a3,0xe3d3b2,0xf5dfb9);
const imageCache=new Map<string,HTMLCanvasElement>();const blank:Seg[]=[];
function bake(a:number,b:number,segments:Seg[],mask:number){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=N;const c=canvas.getContext('2d')!,im=c.createImageData(N,N),out=new Uint32Array(im.data.buffer);
 const x0=a*SIZE,y0=b*SIZE;habitats(out,a,b);
 const trails=new Uint8Array(N*N),boards=new Uint8Array(N*N);
 const eachBox=(lx:number,ly:number,hx:number,hy:number,fn:(x:number,y:number,k:number)=>void)=>{
  const j0=Math.max(0,Math.floor((ly-y0)/PX)),j1=Math.min(N-1,Math.ceil((hy-y0)/PX)),i0=Math.max(0,Math.floor((lx-x0)/PX)),i1=Math.min(N-1,Math.ceil((hx-x0)/PX));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)fn(x0+(i+.5)*PX,y0+(j+.5)*PX,j*N+i);
 };
 // A bridge is always in front when a track and a boardwalk cross.
 for(let pass=0;pass<2;pass++)for(const g of segments){
  if(Number(g.bridge)!==pass||(mask&(1<<g.ri))===0)continue;const bx=g.ax+g.dx*g.len,by=g.ay+g.dy*g.len,m=g.width*.5+10;
  const zone=g.ri===2||g.ri===4||g.ri===15?2:g.ri===5||g.ri===6||g.ri===14?1:0;
  const tag=g.ri===3||g.ri===12?1:[7,8,9,10,13].includes(g.ri)?2:0;
  eachBox(Math.min(g.ax,bx)-m,Math.min(g.ay,by)-m,Math.max(g.ax,bx)+m,Math.max(g.ay,by)+m,(x,y,k)=>{
   const u=(x-g.ax)*g.dx+(y-g.ay)*g.dy,ac=-(x-g.ax)*g.dy+(y-g.ay)*g.dx,ax=Math.abs(ac),along=g.ofs+u;
   if(u<-.7||u>g.len+.7){ // The rounded apex is filled naturally at a bend instead of a triangular gap.
    const du=u<0?-u:u-g.len,z=Math.hypot(ac,du);if(z>g.width*.5-1)return;
    if(g.bridge){if(!boards[k])wood(out,k,ac,along,g.ri,zone,g.width,g.id);return;}
    if(!trails[k])trail(out,k,x,y,z,along,g.width,g.ri,g.id,tag,0);return;
   }
   if(!g.bridge){
    const straight=clamped(Math.min(u,g.len-u)/20,0,1);
    if(ax<=g.width*.5+4){trail(out,k,x,y,ac,along,g.width,g.ri,g.id,tag,trails[k]>.7?straight*.30:straight);if(ax<g.width*.43)trails[k]++;}return;
   }
   const cap=g.width*.5;if(ax>cap+8)return;
   const front=ac*(g.dx>=0?1:-1)>0,gap=ax-cap,h=hash(Math.floor(along/12),g.id,430),edge=h> .84?1.4:0;
   if(gap>-.3-edge){
    if(boards[k])return;
    const pontoon=routes[g.ri].id==='thread-crossing'||routes[g.ri].id==='cassafloat',span=rem(along+3*g.ri,pontoon?56:91),lower=front?3.9+edge:1.6;
    if(gap<lower){wood(out,k,ac,along,g.ri,zone,g.width+Math.abs(gap)*2+1.4,g.id,true);}
    else if(front&&gap<(pontoon?7:7.8)&&span<(pontoon?16:6))out[k]=toABGR(pontoon?(span<2||span>13?0x365457:0x507170):span<2?0xa0825b:0x6b5947);
    else if(front&&gap<6.4)out[k]=toABGR(0x3e5b55,74);
    return;
   }
   wood(out,k,ac,along,g.ri,zone,g.width,g.id);boards[k]=1;
   // Stout piles flank the walkway only at supports. Tar line, ring and a sun-bleached end.
   const pin=rem(along+g.ri*13,91);if(ax>cap-4&&ax<cap+4&&pin<6){out[k]=pin<2?toABGR(0xe6ca96):ax>cap+1?iron:grainDark;}
  });
 }
 decks.forEach(([x,y,w,h],j)=>{
  if(x+w+5<x0||x-4>x0+SIZE||y+h+8<y0||y-3>y0+SIZE)return;
  eachBox(x-2,y-2,x+w+3,y+h+8,(xx,yy,k)=>{
   const vx=xx-x,vy=yy-y;if(vx<0||vx>=w||vy<0||vy>=h+7)return;
   const border=deckEdge(j,vx,w,h);
   if(j===5&&vy>border+4&&apron(vx,vy)){
    // Fan-laid setts with missing stones; lichen deepens the joints. Old sandy
    // lime mortar is left transparent, so the path and native sand show through.
    const xx=vx-88,yy=(vy-52)*1.23,r=Math.hypot(xx,yy),ring=Math.floor(r/11),theta=Math.atan2(yy,xx),arc=rem(theta*(ring+.5)*11+ring*3,16),rv=rem(r,11),stone=Math.floor(theta*(ring+.5)*11/16+ring*3/16),h=hash(ring,stone,721);
    if(vy>81&&h<.39||rv>9.6||arc<1.6||h<.12)return;
    let t=3+(h>.72?1:h<.33?-1:0);if(rv<2.2)t++;if(rv>8||arc>14)t--;if(noise(vx*.31,vy*.37)>.73)t++;
    out[k]=mossStone[clamped(t,0,6)];return;
   }
   if(!border||vy>=border+7)return;
   if(vy>border+3&&rem(vx+12,49)>7)return;
   if(vy>border){
    const lag=j===0||j===7||j===8||j===9||j===10,peg=rem(vx+2*j,49),height=vy-border;
    if(height>=4){out[k]=toABGR(peg<3?0xa8895e:0x645046);return;}
    out[k]=toABGR(height<2?(peg<4?0xdbb27c:0xb89464):(lag&&peg<8?0x5c7069:0x856449));return;
   }
   const edge=Math.min(vx,w-vx);wood(out,k,vx-w*.5,vy+3.4,44+j,j===5||j===3||j===4?1:j<3?2:0,w,j+45);
   // Cleat shadows, small side fixings, and the exposed cross-grain front of the sill.
   if(vy>border-3)out[k]=toABGR(rem(vx+27*j,67)<2?0x795b49:0xb3956c);
   if(edge<3&&rem(vy+7,49)<4)out[k]=iron;
  });
 });
 c.putImageData(im,0,0);return canvas;
}
export function paintLand(c:C,v:View,state:any){
 let mask=0;for(let i=0;i<routes.length;i++)if(routeOpen(routes[i],state))mask|=1<<i;
 const m=c.getTransform(),axis=m.b===0&&m.c===0&&m.a>0&&m.d>0;
 const fx=(a:number)=>axis?Math.round(a*SIZE*m.a+m.e):a*SIZE,fy=(b:number)=>axis?Math.round(b*SIZE*m.d+m.f):b*SIZE;
 c.save();if(axis)c.setTransform(1,0,0,1,0,0);
 for(let b=Math.floor(v.top/SIZE);b<=Math.floor(v.bottom/SIZE);b++)for(let a=Math.floor(v.left/SIZE);a<=Math.floor(v.right/SIZE);a++){
  const id=tileId(a,b),segs=bins.get(id)??blank;let bits=0;for(const s of segs)bits|=1<<s.ri;
  const key=id+':'+(bits&mask);let sheet=imageCache.get(key);if(!sheet){sheet=bake(a,b,segs,mask);imageCache.set(key,sheet);if(imageCache.size>100)imageCache.delete(imageCache.keys().next().value!);}
  c.drawImage(sheet,fx(a),fy(b),fx(a+1)-fx(a),fy(b+1)-fy(b));
 }
 c.restore();
}
// A botanical pair for the brackish interior. Each leaflet, root & bark scar is drawn
// on integer source pixels; the rooted prop is a single cached sprite for contact physics.
const plants=new Map<string,HTMLCanvasElement>();
function plantArt(kind:string,v:number){
 const id=kind+(v%8);let old=plants.get(id);if(old)return old;
 const c=document.createElement('canvas'),m=kind==='roots';c.width=m?116:68;c.height=m?112:53;const g=c.getContext('2d')!,R=rng((v%8)*3203+(m?845:923));
 const bx=Math.floor(c.width/2),by=c.height-11;
 const dot=(x:number,y:number,w:number,h:number,col:string)=>{g.fillStyle=col;g.fillRect(bx+Math.round(x),by+Math.round(y),w,h);};
 const stroke=(x:number,y:number,ex:number,ey:number,width:number,col:string)=>{const n=Math.max(Math.abs(ex-x),Math.abs(ey-y));for(let i=0;i<=Math.ceil(n);i++){const f=i/Math.max(1,n);dot(x+(ex-x)*f,y+(ey-y)*f,width,width,col);}};
 const foliage=['#173f40','#205745','#31744a','#4a9351','#75ad50','#a9c45a','#d7de7a'];
 if(m){
  const lean=(R()-.5)*12,rootY=-18-Math.floor(R()*5),high=54+Math.floor(R()*8);
  // Negative spaces under forked roots distinguish mangroves from a palm with a new crown.
  for(let i=0;i<14;i++){const side=i%2?1:-1,x=side*(8+R()*28),cy=(R()-.5)*10,y=rootY-R()*11,knee=x*(.65+R()*.12),cY=-14-R()*4;
   stroke(lean*.22,y,knee,cY,4,'#503d37');stroke(knee,cY,x,cy,3,'#493c35');stroke(lean*.22,y,knee,cY-1,2,'#aa7247');stroke(knee,cY,x,cy-1,1,'#c38f56');
   dot(knee,cY-2,3,2,'#d7a164');if(i%3===0){stroke(x,cy,x+side*4,cy+1,2,'#705a43');dot(x,cy-1,2,1,'#c0aa67');}}
  for(let i=0;i<high-15;i++){const t=i/(high-15),x=lean*t,y=-i-14,w=Math.max(2,Math.round(7-4*t));for(let k=-w;k<=w;k++){
   const sel=k>1?1:k<-3?2:3;dot(x+k,y,1,1,['#513e35','#69503b','#a77146','#b78550','#bda163'][Math.max(0,Math.min(4,sel+(R()<.13?-1:0)+(i>24&&R()<.09?1:0)))]);
  }}
  const branches:{x:number;y:number}[]=[];
  for(let j=0;j<9;j++){const a=j/8*Math.PI+.08*(R()-.5),x=Math.cos(a)*(26+R()*7)+lean,y=-high-Math.sin(a)*(9+R()*11)+R()*4;
   const bendX=x*.57,bendY=-high+4+R()*6;stroke(lean*.65,-high+18,bendX,bendY,4,'#765c43');stroke(bendX,bendY,x,y,3,'#705943');stroke(lean*.65-1,-high+18,bendX-1,bendY,1,'#d4a36a');branches.push({x,y});}
  // Deep, offset masses of waxy leaves. Backlit edges, a stroke on the midrib, and
  // strips of sky between adjacent crowns keep the outline ragged rather than circular.
  branches.sort((a,b)=>a.y-b.y);
  for(const br of branches){const z=Math.floor(R()*2);for(let n=0;n<28;n++){
    const a=R()*Math.PI*2,l=Math.sqrt(R()),x=br.x+Math.cos(a)*13*l,y=br.y+Math.sin(a)*9*l,side=R()>.42?1:-1,ll=3+Math.floor(R()*6),vertical=R()>.72,up=-Math.floor(R()*3);
    for(let i=0;i<ll;i++){const f=i/(ll-1),w=1+Math.round(Math.sin(Math.PI*f)*(1.2+z*.5)),xx=x+(vertical?i*.42:i)*side,yy=y+(vertical?i*.88:Math.sin(Math.PI*f)*up+f*3);
     const light=(y<br.y?1:0)+(n>19?1:0);dot(xx,yy-w,w+1,w*2,foliage[Math.min(4,light+z)]);dot(xx,yy-w,w,w,foliage[Math.min(6,light+z+2)]);
     if(i%3===1&&n%4===0)dot(xx,yy-w,1,1,foliage[6]);}
   }if(R()>.5){stroke(br.x+2,br.y+3,br.x-1,br.y+19,1,'#687a48');dot(br.x-1,br.y+16,2,5,'#8e9255');}}
 }else{
  // Feathered fronds taper leaflet by leaflet; a younger coiled fiddlehead at the centre.
  const size=19+R()*5;for(let j=0;j<11;j++){
   const side=j%2?1:-1,f=j/10,lx=side*(5+f*size+R()*3),ly=-21+f*18+R()*3,h=4+R()*5;
   const count=9+Math.floor(Math.abs(lx)*.2);let px=0,py=0;
   for(let i=1;i<=count;i++){const t=i/count,x=lx*t,y=ly*t-Math.sin(Math.PI*t)*h;
    stroke(px,py,x,y,1,foliage[j<4?2:4]);const leaf=(.5+Math.sin(Math.PI*t)**.75)*3.8*(j<4?.87:1);
    stroke(x,y,x-side*leaf*.11,y-leaf,2,foliage[j<4?2:4]);stroke(x,y,x+side*leaf*.72,y+leaf*.53,1,foliage[j<4?3:5]);
    if(i>2&&i%2===0)dot(x-side*leaf*.11,y-leaf,1,1,foliage[j<4?5:6]);px=x;py=y;
   }}stroke(1,0,2,-13,1,'#abc969');stroke(2,-13,4,-16,1,'#cddd8a');dot(4,-16,3,1,'#cfdf80');dot(6,-15,1,3,'#73a553');dot(4,-13,2,1,'#88b758');
 }
 plants.set(id,c);return c;
}
export function drawBrackishPlant(c:C,kind:string,v:number,t:number){const s=plantArt(kind,v);c.save();const lean=Math.sin(t*1.14+v*1.71)*.012+Math.sin(t*.57+v)*.006;c.transform(1,0,lean,1,0,0);c.drawImage(s,-Math.floor(s.width/2),11-s.height);c.restore();}
export const onPlankedDeck=(x:number,y:number)=>decks.some(([a,b,w,h],j)=>x>=a&&y>=b&&x<a+w&&(y<b+deckEdge(j,x-a,w,h)||j===5&&apron(x-a,y-b)));
// Wrack above the tide and weathered rock at altitude read from their silhouettes,
// not a recolouring of a beach pebble. Their low profiles do not imply collision walls.
const scraps=new Map<string,HTMLCanvasElement>();
export function drawGroundRelic(c:C,kind:string,v:number){
 const key=kind+v%8;let sheet=scraps.get(key);if(!sheet){
  sheet=document.createElement('canvas');sheet.width=94;sheet.height=48;
  const g=sheet.getContext('2d')!,R=rng(245+19*(v%8)),box=(col:string,x:number,y:number,w=1,h=1)=>{g.fillStyle=col;g.fillRect(47+Math.round(x),37+Math.round(y),w,h);};
  if(kind==='shelf'){
   const rh=v%3===0?['#80735b','#9c8868','#bca27b','#d5ba92','#edce9c','#ffe1b0']:['#74745e','#8d8a70','#a4a488','#babe98','#d6d3ac','#eee3bb'];
   for(let j=0;j<5;j++){
    const cx=j<2?(j-.5)*24+R()*5:(R()-.5)*41,cy=j<2?-6:(R()-.5)*9,hw=6+Math.floor(R()*16),rise=2+Math.floor(R()*5),depth=2+Math.floor(R()*5),sz=2+R()*2,phase=R()*9;
    for(let i=-hw;i<=hw;i++){
     const n=i/hw,u=1-n*n,r=R(),roof=Math.floor(cy-rise*u-Math.sin(i*.155+phase)*1.5+(r-.5)*1.5),lip=Math.round(cy+depth*u+(i*.035)),left=n<-.47?0:1;
     box('#8875583c',cx+i+2,lip+1,2,2);for(let y=roof;y<=lip;y++){
      const side=y>roof+sz*u,streak=Math.abs(y-lip+3-Math.sin(i*.09+phase)*1.5)<.65;
      let shade=side?(y===lip?0:streak?3:1+left):y===roof?5:n<.4?4:3;
      if(!side&&R()>.92)shade--;if(side&&R()>.94)shade++;box(rh[Math.max(0,Math.min(5,shade))],cx+i,y);
     }
     if(r>.87&&u>.55){box('#8d9659',cx+i,roof+1,2,1);box('#b0b86a',cx+i-1,roof,2,1);}
    }
   }
  }else{
   const flip=v%2?1:-1;
   const branch=(x:number,y:number,ex:number,ey:number,width:number,arch:number)=>{const n=Math.max(Math.abs(ex-x),Math.abs(ey-y));for(let i=0;i<=n;i++){
    const u=i/n,xx=x+(ex-x)*u,yy=y+(ey-y)*u+Math.sin(u*Math.PI)*arch,r=Math.max(1,Math.floor(width*(1-u*.68))),grain=R();
    box('#997d5b55',flip*xx+2,yy+2,2,r+1);box('#785c4b',flip*xx,yy,2,r+1);box(grain>.58?'#bb9c78':'#c6af8a',flip*xx,yy,2,r);if(r>1)box(grain>.30?'#ead4a6':'#bd9d7b',flip*xx,yy-1,2,r-1);
    if(i>n*.33&&r>2&&i%7===1)box('#997858',flip*xx,yy,2,1);
   }};
   branch(-24,0,24,-6,5,-2);branch(-5,-4,9,-12,4,-1);branch(5,-9,6,-16,2,-1);branch(4,-4,19,1,3,1);branch(16,0,23,-1,1,0);
   for(let i=0;i<6;i++){const x=flip*(-15+R()*18),y=1+R()*4;box('#a19966',x,y,3,1);box('#d2b88b',x+1,y-1,2,1);}
  }scraps.set(key,sheet);
 }
 c.drawImage(sheet,-47,-37);
}

// Shore reeds, storm-folded evergreens and ridge brush all use different silhouettes.
// v is a stable atlas index: colour variation doesn't alter physics or island routes.
export function drawCoastalReeds(c:C,v:number,t:number){
 const id='r'+v%8;let sheet=plants.get(id);if(!sheet){
  sheet=document.createElement('canvas');sheet.width=58;sheet.height=52;
  const g=sheet.getContext('2d')!,R=rng(282+v%8*1031);
  const px=(col:string,x:number,y:number,w=1,h=1)=>{g.fillStyle=col;g.fillRect(29+Math.round(x),45+Math.round(y),w,h);};
  const salt=v%3===0,bur=v%4===0,flags=salt?['#405f50','#65885a','#9db267','#c6cb78','#eee1a0']:['#2c5948','#55794d','#83ab59','#bbca74','#dce397'];
  for(let i=0;i<5;i++){const dx=(R()-.5)*24,dy=R()*3;px('#6a6d4b52',dx,dy+1,3+R()*5,1);}
  for(let i=0;i<18;i++){
   const start=(R()-.5)*13,y0=(R()-.5)*3,x1=start+(R()-.5)*37,y1=-10-(1-Math.abs(start)/11)*(10+R()*(bur?15:23)),lean=(R()-.5)*9,tip=R()>.7;
   const len=Math.ceil(Math.abs(y1-y0));let last=start;
   for(let j=0;j<=len;j++){const f=j/len,x=start+(x1-start)*f*f+Math.sin(f*Math.PI)*lean,y=y0+(y1-y0)*f,w=f<.67&&!(i%3)?2:1;
    px(flags[i<7?0:f>.56?3:2],Math.min(last,x),y,Math.max(1,Math.floor(Math.abs(x-last))+w),1);if(w>1&&i>8)px(flags[f>.53?4:3],x,y);last=x;
   }
   if(tip){const x=x1,y=y1,color=salt?'#bd955a':'#a97d50';px(flags[1],x,y-2,1,5);px(color,x-.5,y-7,2,6);px('#e1b877',x-1,y-6,1,4);px('#eedb99',x+1,y-5,1,3);}
  }
  plants.set(id,sheet);
 }
 c.save();c.transform(1,0,Math.sin(t*2.7+v)*.078,1,0,0);c.drawImage(sheet,-29,-45);c.restore();
}
export function drawWindTree(c:C,v:number,t:number){
 const id='t'+v%16;let sheet=plants.get(id);if(!sheet){
  sheet=document.createElement('canvas');sheet.width=142;sheet.height=122;
  const g=sheet.getContext('2d')!,R=rng(61+v%16*587);
  const px=(col:string,x:number,y:number,w=1,h=1)=>{g.fillStyle=col;g.fillRect(71+Math.round(x),112+Math.round(y),w,h);};
  const kind=(v-6)%4,lean=(kind===0?-1:kind===1?1:kind===2?-1:1)*(11+R()*14),h=(kind===2?50:60)+Math.floor(R()*27);
  const bark=['#4f3d37','#715444','#96704e','#b78e5b','#d3ac75'];
  const branch=(ax:number,ay:number,bx:number,by:number,curve:number,width:number)=>{
   const n=Math.max(Math.abs(by-ay),Math.abs(bx-ax),1);
   for(let j=0;j<=n;j++){const f=j/n,s=Math.sin(Math.PI*f),x=ax+(bx-ax)*f+curve*s,y=ay+(by-ay)*f,w=Math.max(2,Math.round(width*(1-f*.65)+(f<.12?1:0)));
    for(let i=0;i<w;i++){const tone=i===w-1?0:i===0?2:i===1?4:i<.54*w?3:1;
     px(bark[Math.max(0,tone-(R()<.10?1:0))],x+i-w*.5,y,1,2);
    }
    if(f>.15&&R()>.88)px(bark[1],x-w*.25,y,1+(R()>.4?1:0),1);
   }
  };
  for(let j=0;j<5;j++)branch((j-2)*(3.1+R()*2),R()*3,0,-13,(R()-.5)*7,2+Math.floor(R()*3));
  branch(0,0,lean,-h,-lean*.4,10);
  const pal=kind===2?['#194342','#245d4a','#3f7c4c','#649852','#89b259','#b2ca65','#d8df86']:kind===3?['#173d48','#245957','#3b7861','#55946a','#79ad6e','#a2c885','#cce19a']:['#193e42','#255947','#367249','#58934a','#7cad4d','#a7c657','#d2dd79'];
  const twigAr=[];for(let j=0;j<8;j++){
   const f=j/7,branchSide=j%2===0?-1:1,x=lean*(.65+f*.42)+branchSide*(8+R()*(kind===2?31:23))+(kind===1?15:kind===2?6:0),y=-h*(.60+f*.39)-R()*(kind===2?10:17);
   branch(lean*f*.77,-h*(.36+f*.41),x,y,branchSide*(-3-R()*5),3+Math.floor(R()*4));twigAr.push({x,y,z:R()});
  }
  twigAr.sort((a,b)=>a.y-b.y);
  for(const {x,y,z} of twigAr){const w=kind===2?23:kind===3?13:19,hi=kind===0?16:kind===1?10:kind===2?10:17;
   const cluster=(cx:number,cy:number,scale:number)=>{
    const rx=(w-5*z)*scale,ry=(hi-2*z)*scale;
    for(let j=-Math.floor(ry);j<=ry;j++){const Q=Math.sqrt(Math.max(0,1-(j/ry)**2));for(let i=-Math.floor(rx*Q);i<=rx*Q;i++){
     const n=noise((x+i)*.19+v*3,(cy+j)*.21),k=R(),edge=(i/rx)**2+(j/ry)**2;
     if(edge>.84&&k>.45||n<.27&&edge>.59||n<.22&&k>.47)continue;
     const micro=noise((x+i)*.48-v*3,(cy+j)*.52),layer=Math.floor((n-.30)*5+2.7-(j/ry)*2-(i/rx)*.45)+(z>.80?1:0)+(micro>.73?1:micro<.34?-1:0);
     px(pal[clamped(layer-(edge>.8?1:0),0,6)],cx+i,cy+j,1+(k>.94?1:0),1);
     if(layer>3&&micro>.79&&k>.68)px(pal[Math.min(6,layer+1)],cx+i,cy+j-1,k>.84?2:1,1);
    }}
   };
   cluster(x,y,.94+z*.15);cluster(x-6-z*4,y-4-z*3,.40+z*.25);if(z>.35)cluster(x+8,y+1,.49+z*.47);
  }
  // Bare tips on the windward side mark the branches without drawing a separate silhouette.
  for(let j=0;j<3;j++){const q=twigAr[Math.floor(R()*twigAr.length)];const dir=kind%2?-1:1;branch(q.x+dir*6,q.y+4,q.x+dir*(18+R()*8),q.y-3,dir*-2,2);}
  plants.set(id,sheet);
 }
 c.save();c.transform(1,0,Math.sin(t*.89+v*2)*.011,1,0,0);c.drawImage(sheet,-71,-112);c.restore();
}
const softShadows = new Map<string,HTMLCanvasElement>();
export function drawPlantGroundShadow(c:C,kind:string,v:number){
 const key=kind+v%6;let sheet=softShadows.get(key);if(!sheet){
  sheet=document.createElement('canvas');sheet.width=94;sheet.height=38;const g=sheet.getContext('2d')!,R=rng(99+v%6*1049);
  const grass=kind==='fern',mang=kind==='roots',lx=grass?19:mang?36:31,ly=grass?7:mang?11:13,soft=grass?'#76634224':mang?'#31584620':'#77724f28',deep=grass?'#59634331':mang?'#304d4042':'#50583d3f';
  for(let y=-ly;y<ly+6;y++)for(let x=-lx;x<lx+14;x++){
   const yy=y-3,xx=x-7,rad=(xx/lx)**2+(yy/ly)**2,n=noise(xx*.17+v,yy*.27);
   if(rad>.98+n*.27||rad>.7&&R()<.21)continue;
   const col=rad<.68&&(n>.34||rad<.12)?deep:soft;g.fillStyle=col;g.fillRect(44+x,15+y,1,1);
  }
  for(let j=0;j<(grass?2:5);j++){g.fillStyle=deep;g.fillRect(33+j*3,15+j%3,6+Math.floor(R()*5),1);}
  softShadows.set(key,sheet);
 }
 c.drawImage(sheet,-44,-15);
}
