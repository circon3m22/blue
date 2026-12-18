// The ferrymaster's pocket chart. Relief is painted once into a native pixel plate;
// every coastline, tidal creek, path and gate is still taken from the movement world.
import {terrainAt,solidAt,landAt,creeks,districts,routes,discoveries,routeOpen} from './world-geo.mjs';
type C=CanvasRenderingContext2D;type Point=[number,number];type XY={x:number,y:number};
const W=288,H=202,STEP=21.5,X0=100,Y0=290;
const xy=(x:number,y:number):Point=>[Math.round((x-X0)/STEP),Math.round((y-Y0)/STEP)];
const bx=(x:number)=>X0+x*STEP,by=(y:number)=>Y0+y*STEP;
const SWATCH={D:'#21586e',d:'#33788a',t:'#43a7af',s:'#74cbbb',f:'#bfebcd',
 k:'#263e47',h:'#44654f',l:'#a5bc74',g:'#67966a',w:'#f7e4ab',p:'#d8bd83',m:'#997b65',
 b:'#5c796e',r:'#bd7561',a:'#f0ab6f',e:'#809c83',u:'#efe9cc',z:'#527272',j:'#8fa98b'} as Record<string,string>;
function pix(c:C,col:string,x:number,y:number,w=1,h=1){c.fillStyle=SWATCH[col]||col;c.fillRect(x|0,y|0,w,h);}
function line(c:C,col:string,x0:number,y0:number,x1:number,y1:number,stroke=1,dash=0,phase=0){
 x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
 const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let err=dx+dy;
 while(true){if(!dash||((phase++)%dash!==dash-1))pix(c,col,x0-Math.floor(stroke/2),y0-Math.floor(stroke/2),stroke,stroke);if(x0===x1&&y0===y1)break;
 const e=2*err;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}
}
const stamps:Record<string,string[]>={
 palm:['...gg....','..glg.gl.','.lhghglg.','gg.kgh..g','...hk....','...mk....','..hmm....'],
 grove:['...l.....','..lgh..g.','.lggk.lgh','gghhgghhk','.hkk.hkk.','..mk..hk.'],
 hill:['.....u.....','....uej....','...ueejj...','..lgebjjz..','.eebbbjzzz.','zzzzzzzzzzz'],
 stone:['..ee..','.ejjb.','bjjbzz'],
 grass:['.gl.g.','..hh..'],
 home:['...r....','..aar...','.arrrr..','rrrmmmk.','.wwrkk..','.pmkkk..','..kk....'],
 hut:['..aaa..','.awmaa.','ammmmkk','.pwmkk.','.pmkkk.'],
 lock:['k....k','ue..ue','wk..wk','kkuukk','.kwwk.','k...kk'],
 light:['..kk.','.rark','..uw.','..rw.','..rr.','.urrk','.urrk','kkwkkk'],
 pier:['.....k..','k...uk..','kwkkwwk.','..kpkkk.','.pkp..k.','pkp.....'],
 boat:['..kk.','..ku.','..ku.','.wkuu','kkmrrk','.kkk..'],
 reeds:['..g...h','l.g..g.','.hh.h..','..h.h..'],
 whitebird:['u..u','.uu.'],
};
function stamp(c:C,name:string,x:number,y:number){const s=stamps[name];for(let j=0;j<s.length;j++)for(let i=0;i<s[j].length;i++)if(s[j][i]!=='.')pix(c,s[j][i],i+x,j+y);}
function contains(x:number,y:number,p:Point[]){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
const relief: [string,Point[]][]=[
 ['g',[[69,117],[76,77],[96,78],[112,52],[139,56],[139,88],[124,103],[118,126],[84,146]]],
 ['l',[[116,87],[116,45],[139,27],[165,17],[192,13],[219,20],[236,39],[222,64],[205,78],[191,92],[170,100],[139,92]]],
 ['j',[[126,66],[133,40],[154,32],[172,16],[190,18],[200,28],[193,41],[174,43],[158,62],[147,70],[136,72]]],
 ['e',[[135,59],[141,42],[156,37],[175,22],[187,22],[180,31],[164,40],[157,51],[145,59]]],
 ['l',[[152,66],[164,48],[183,44],[194,47],[196,61],[186,73],[168,87],[153,84]]],
 ['#acc691',[[151,80],[160,67],[174,63],[185,66],[176,72],[164,74]]],
 ['#c5c892',[[157,84],[165,77],[176,76],[168,82]]],
 ['g',[[198,62],[210,42],[225,36],[235,45],[235,60],[251,77],[248,99],[228,102],[217,80]]],
 ['l',[[148,176],[162,153],[204,147],[214,154],[200,173],[177,180]]],
];
const clusters:[string,Point[]][]=[
 ['grove',[[181,62],[187,57],[184,65],[190,53],[166,78],[163,81],[176,81],[170,84],[198,43],[204,47],[83,108],[91,107],[88,103],[97,99],[92,94],[86,96],[99,92],[111,111],[101,118],[105,113],[77,118],[214,60],[219,61],[222,64],[213,55],[220,54],[229,68],[226,74],[236,76],[203,48],[171,169],[179,170]]],
 ['hill',[[141,39],[150,36],[158,31],[166,25],[172,23],[150,52],[141,57],[134,60],[178,20]]],
 ['stone',[[177,49],[182,58],[169,65],[183,36],[201,40],[188,39],[130,78],[135,76],[140,69],[157,59],[151,64],[183,28],[177,32],[222,39],[222,89],[243,91],[119,87],[158,65],[131,58],[71,148]]],
 ['palm',[[31,166],[35,164],[45,146],[46,151],[70,130],[78,143],[270,164],[264,167],[267,160],[244,159],[242,149],[235,132],[229,111],[112,165],[123,170],[156,172]]],
 ['home',[[54,137],[56,132],[61,133],[69,131],[240,169],[249,163],[257,171],[262,173]]],
 ['hut',[[59,137],[67,134],[74,130],[234,176],[252,170],[247,164],[84,132]]],
 ['reeds',[[92,126],[99,130],[108,125],[93,120],[84,124],[86,117],[123,99],[107,162],[240,122],[237,117]]],
 ['grass',[[47,162],[44,155],[32,170],[102,164],[153,164],[223,144],[229,125],[246,135],[269,174],[119,118],[85,131],[81,111],[213,40],[196,30]]],
];
function distance(mask:Uint8Array){
 const dd=Int16Array.from(mask,v=>v?0:999);
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;dd[i]=Math.min(dd[i],dd[i-1]+3,dd[i-W]+3,dd[i-W-1]+4,dd[i-W+1]+4);}
 for(let y=H-2;y>0;y--)for(let x=W-2;x>0;x--){const i=y*W+x;dd[i]=Math.min(dd[i],dd[i+1]+3,dd[i+W]+3,dd[i+W+1]+4,dd[i+W-1]+4);}
 return dd;
}
function sheet(){const a=document.createElement('canvas');a.width=W;a.height=H;return a;}
let source:HTMLCanvasElement|undefined;
function engrave(){
 const plate=sheet(),c=plate.getContext('2d')!,mask=new Uint8Array(W*H);
 for(let i=0;i<mask.length;i++)mask[i]=+landAt(bx(i%W),by((i/W)|0));
 const depth=distance(mask),inland=distance(mask.map(v=>1-v));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=x+y*W,d=depth[i],e=inland[i];let col='D';
  if(mask[i]){col=e<=3?'f':e<8?'w':e<13?'p':'#cece8f';if(e>8)for(const [v,poly] of relief)if(contains(x,y,poly))col=v;}
  else if(d<=3)col='f';else if(d<=7)col='s';else if(d<=15)col='t';else if(d<=26)col='#509ba0';else if(d<=40)col='#418995';else if(d<=61)col='d';else if(d===75||d===76)col='#3c7786';
  pix(c,col,x,y);
 }
 // Short soundings in long horizontal rows, not a dot gradient. Whitewater stays along true shallows.
 for(let y=7;y<H-3;y+=9)for(let ax=5;ax<W-8;ax+=16){const x=ax+((y*7+ax*11)%13),yy=y+((x*13)%3),dep=depth[x+yy*W];
   if(dep>35){pix(c,dep>61?'#356b7d':'#65a5aa',x,yy,3);if((x+y)%3!==0){pix(c,dep>61?'#356b7d':'#65a5aa',x+3,yy-1,2);pix(c,dep>61?'#356b7d':'#65a5aa',x+5,yy,2);}}
 }
 for(const r of creeks)for(let j=1;j<r.pts.length;j++){let [x,y]=xy(...r.pts[j-1] as Point),[u,v]=xy(...r.pts[j] as Point);line(c,'s',x,y,u,v,Math.max(1,Math.round(r.width/STEP)));}
 for(const [name,pts] of clusters)for(const [x,y] of pts){const s=stamps[name];if(inland[(y+s.length-2)*W+x+((s[0].length/2)|0)]>3)stamp(c,name,x,y);}
 for(const [x,y] of [[48,72],[53,69],[151,146],[161,144]])stamp(c,'whitebird',x,y);
 stamp(c,'boat',192,144);stamp(c,'boat',38,178);stamp(c,'boat',271,151);
 return plate;
}
const annotations:Record<string,[number,number,string,string]>={
 landing:[12,190,'Бухта','left'],floating:[6,133,'Квартал','left'],mangroves:[65,105,'Мангры','center'],sluice:[100,82,'Шлюз','center'],
 ridge:[131,17,'Хребет','center'],lighthouse:[225,11,'Маяк','center'],shoal:[266,96,'Отмель','right'],pier:[249,190,'Причал','center']
};
const icons:Record<string,string>={landing:'boat',floating:'home',mangroves:'grove',sluice:'lock',ridge:'hill',lighthouse:'light',shoal:'reeds',pier:'pier'};
const optional=new Set(['reedbank','heron-spur','thread-crossing']);
type Vertex={x:number,y:number,adj:number[],trail:number};
const length=(a:XY,b:XY)=>Math.hypot(a.x-b.x,a.y-b.y);
const valid=(p:XY)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function walkable(a:XY,b:XY,s:any){
 const n=Math.max(1,Math.ceil(length(a,b)/10));
 for(let k=0;k<=n;k++){const x=a.x+(b.x-a.x)*k/n,y=a.y+(b.y-a.y)*k/n;if(solidAt(x,y)||terrainAt(x,y,s)==='water')return false;}
 return true;
}
let nav:{signature:string,v:Vertex[]}|undefined;
function trails(s:any){
 const open=routes.map(r=>routeOpen(r,s));const signature=open.map(v=>+v).join('');if(nav?.signature===signature)return nav.v;
 const v:Vertex[]=[],bins=new Map<string,number[]>(),key=(x:number,y:number)=>x+','+y;
 const edge=(a:number,b:number)=>{if(!v[a].adj.includes(b)&&walkable(v[a],v[b],s)){v[a].adj.push(b);v[b].adj.push(a);}};
 for(let ri=0;ri<routes.length;ri++){if(!open[ri])continue;const r=routes[ri];let last=-1;
  for(let i=1;i<r.pts.length;i++){const [x,y]=r.pts[i-1],[u,w]=r.pts[i],n=Math.max(1,Math.ceil(Math.hypot(u-x,w-y)/43));
   for(let j=i===1?0:1;j<=n;j++){const cur={x:x+(u-x)*j/n,y:y+(w-y)*j/n,adj:[],trail:ri};const idx=v.push(cur)-1,xx=Math.floor(cur.x/75),yy=Math.floor(cur.y/75);
    if(last>=0)edge(last,idx);last=idx;
    for(let b=yy-1;b<=yy+1;b++)for(let a=xx-1;a<=xx+1;a++)for(const p of bins.get(key(a,b))??[]){if(v[p].trail!==ri&&length(cur,v[p])<65)edge(idx,p);}
    const k=key(xx,yy),list=bins.get(k)??[];list.push(idx);bins.set(k,list);
   }
  }
 }
 nav={signature,v};return v;
}
/** Give directions only over verified open world geometry. Never draw the familiar
 * straight-through-the-lagoon arrow. Close interactions and locked rooms need no route. */
export function chartCourse(s:any):XY[]{
 const a=s?.player,b=s?.target??s?.hud?.target;if(!valid(a)||!valid(b)||length(a,b)<125||s?.hud?.vehicleAllowed===false||s?.hud?.autoRide)return [];
 const v=trails(s);
 const attach=(p:XY)=>v.map((q,i)=>({i,d:length(p,q)})).filter(t=>t.d<460).sort((a,b)=>a.d-b.d).filter(t=>walkable(p,v[t.i],s)).slice(0,6);
 const starts=attach(a),ends=attach(b);if(!starts.length||!ends.length)return [];
 const scores=new Float64Array(v.length).fill(Infinity),prev=new Int32Array(v.length).fill(-1),open=new Set<number>(),finish=new Map(ends.map(t=>[t.i,t.d]));let best=Infinity,goal=-1;
 for(const t of starts){scores[t.i]=t.d;open.add(t.i);}
 while(open.size){let cur=-1,lo=Infinity;for(const i of open){const d=scores[i]+length(v[i],b);if(d<lo){lo=d;cur=i;}}if(cur<0||lo>=best)break;open.delete(cur);
  const tail=finish.get(cur);if(tail!==undefined&&scores[cur]+tail<best){best=scores[cur]+tail;goal=cur;}
  for(const n of v[cur].adj){const d=scores[cur]+length(v[cur],v[n]);if(d+.01<scores[n]){scores[n]=d;prev[n]=cur;open.add(n);}}
 }
 if(goal<0)return [];const poly:XY[]=[b];for(let idx=goal;idx!==-1;idx=prev[idx])poly.push(v[idx]);poly.push(a);return poly.reverse().filter((p,i,v)=>!i||length(p,v[i-1])>.1);
}
const ticks=(n:number)=>Array.from({length:n},(_,i)=>i);
function mark(c:C,col:string,x:number,y:number,s:number){const q=Math.max(2,Math.round(s));
 for(let i=-q;i<=q;i++){const dx=q-Math.abs(i);pix(c,col,x-dx,y+i);pix(c,col,x+dx,y+i);}}
function safe(s:any,id:string){return s?.has?.(id)??(Array.isArray(s)&&s.includes(id));}
// Never invent a road: locked lagoon crossings don't appear as a traversable surface.
function routeInk(c:C,s:any){
 for(const r of routes){if(!routeOpen(r,s))continue;const dots=optional.has(r.id),bridge=r.kind==='bridge',shortcut=r.gate&&s?.cv?.trailSense;
  const pts:Point[]=r.pts.map(([x,y]:Point)=>xy(x,y));for(let i=1;i<pts.length;i++){
   const [x,y]=pts[i-1],[u,v]=pts[i];line(c,shortcut?'#294f56':bridge?'#445e56':'#8c805d',x,y,u,v,dots?1:3);
   line(c,shortcut?'#91f1da':bridge?'#e1ba84':'#f6deb1',x,y,u,v,1,bridge?4:dots?3:0);
  }
 }
 for(const d of districts){const [x,y]=xy(d.x,d.y),name=icons[d.id],s=stamps[name];stamp(c,name,x-Math.floor(s[0].length/2),y+1-s.length);}
}
function compass(c:C,x:number,y:number){
 line(c,'#497d8a',x-11,y,x+11,y);line(c,'#497d8a',x,y-11,x,y+11);
 for(let i=0;i<7;i++){const t=Math.floor(i/2);pix(c,'u',x-t,y-7+i,t+1);if(t)pix(c,'#71a09f',x+1,y-7+i,t);pix(c,'#74a4a2',x-t,y+7-i,2*t+1);}
 pix(c,'w',x,y);pix(c,'#d7cfa7',x-1,y-15,3);pix(c,'#d7cfa7',x-2,y-14,1,3);pix(c,'#d7cfa7',x-1,y-11,3);
}
export function drawKordaMap(c:C,w:number,h:number,state:any){
 if(!(w>0&&h>0))return;source??=engrave();const paper=sheet(),p=paper.getContext('2d')!;p.drawImage(source,0,0);
 routeInk(p,state);
 const course=chartCourse(state);
 if(course.length>1){
  const px=course.map(a=>xy(a.x,a.y));for(let i=1;i<px.length;i++)line(p,'#77503d',...px[i-1],...px[i],3);
  for(let i=1;i<px.length;i++)line(p,'#ffcb71',...px[i-1],...px[i]);
 }
 compass(p,21,32);
 for(const x of ticks(4))pix(p,x%2?'#86a7a5':'#e5e3bd',12+7*x,50,7);pix(p,'#e5e3bd',12,48,1,3);pix(p,'#e5e3bd',40,48,1,3);
 c.save();c.imageSmoothingEnabled=false;c.fillStyle='#21586e';c.fillRect(0,0,w,h);
 // For a short landscape dialog, don't squash the atlas. Extra space is water, not stretched land.
 const s=Math.min((w-4)/W,(h-4)/H),ww=W*s,hh=H*s,ox=Math.round((w-ww)/2),oy=Math.round((h-hh)/2);
 c.drawImage(paper,ox,oy,ww,hh);const sx=(x:number)=>Math.round(ox+x*s),sy=(y:number)=>Math.round(oy+y*s);
 const short=ww<355,fSize=Math.max(9,Math.min(13,Math.round(s*(short?10:9))));
 // Labels are overprinted at display resolution, so Cyrillic remains legible even on a 320px phone.
 const stations=Object.fromEntries(districts.map(d=>[d.id,xy(d.x,d.y)]));
 c.font='600 '+fSize+'px system-ui, sans-serif';c.textBaseline='middle';c.lineJoin='round';
 for(const d of districts){
  let [u,v,label,align]=annotations[d.id];if(!short)label=d.name;
  const [x,y]=stations[d.id];let tx=sx(u),ty=sy(v),tw=c.measureText(label).width;
  if(align==='left')tx+=tw/2;else if(align==='right')tx-=tw/2;
  tx=Math.round(Math.max(tw/2+3,Math.min(w-tw/2-3,tx)));const endX=Math.max(tx-tw/2+1,Math.min(tx+tw/2-1,sx(x))),endY=ty+(ty>sy(y)?-fSize/2:fSize/2);
  c.beginPath();c.strokeStyle='#c1d9bc';c.lineWidth=1;c.moveTo(sx(x),sy(y));c.lineTo(sx(x)+(endX-sx(x))*.36,endY);c.lineTo(endX,endY);c.stroke();
  c.textAlign='center';c.lineWidth=3.5;c.strokeStyle='#284851';c.strokeText(label,tx,ty);c.fillStyle='#fbefcf';c.fillText(label,tx,ty);
 }
 // The optional Trail Sense upgrade names every repaired cut, not only the active objective.
 if(state?.cv?.trailSense){
  const cards:Record<string,[string,string,number,number]>={'lock-cut':['Обход шлюза','Обход',101,98],'lagoon-cut':['Мост через лагуну','Мост',179,122],'southbank':['Южный настил','Настил',146,181]};
  c.textAlign='center';c.font='600 '+Math.max(8,fSize-1)+'px system-ui';c.lineWidth=3;
  for(const r of routes){const k=cards[r.id];if(!k||!routeOpen(r,state))continue;
   const val=k[short?1:0],x=sx(k[2]),y=sy(k[3]);c.strokeStyle='#284851';c.strokeText(val,x,y);c.fillStyle='#b9ffdf';c.fillText(val,x,y);}
 }
 // Survey ruler matches the HUD's convention: 12 world units per metre.
 if(s>.84){c.font='600 '+Math.max(8,Math.min(10,Math.round(8*s)))+'px system-ui';c.fillStyle='#b9d1c3';c.textAlign='left';c.fillText('50 м',sx(43),sy(50));}
 if(course.length>1&&s>.78){
  c.font='600 '+Math.max(9,Math.min(11,Math.round(9*s)))+'px system-ui';c.fillStyle='#ffce82';c.textAlign='left';
  c.fillRect(sx(12),sy(66),Math.max(5,7*s),2);c.fillText('К цели',sx(22),sy(66));
 }
 function pt(a:XY){const [u,v]=xy(a.x,a.y);return [sx(u),sy(v)] as Point;}
 for(const n of discoveries)if(safe(state?.notes,n.id)){const [x,y]=pt(n);line(c,'#26434a',x-3,y,x-1,y+2,3);line(c,'#26434a',x-1,y+2,x+3,y-2,3);line(c,'#f8e6ab',x-3,y,x-1,y+2);line(c,'#f8e6ab',x-1,y+2,x+3,y-2);}
 const dest=state?.target??state?.hud?.target,pl=state?.player;
 for(const a of state?.hud?.extraTargets??[])if(valid(a)){const [x,y]=pt(a);mark(c,'#172d33',x,y,4.2);mark(c,'#ead2a4',x,y,3);}
 if(valid(dest)){const [x,y]=pt(dest);for(const [r,col] of [[7,'#292d3a'],[6,'#ffb85f'],[5,'#ffda88']] as [number,string][])mark(c,col,x,y,r);}
 if(valid(pl)){const [x,y]=pt(pl);pix(c,'#233a42',x-3,y-3,7,7);pix(c,'#233a42',x-2,y-4,5,9);pix(c,'#233a42',x-4,y-2,9,5);pix(c,'#fff2d5',x-2,y-2,5,5);pix(c,'white',x-1,y-3,3,7);pix(c,'white',x-3,y-1,7,3);pix(c,'#46688a',x-1,y-1,3,3);}
 c.restore();
}
export {drawKordaMap as drawMap};
