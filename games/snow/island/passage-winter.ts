// The first two shots of the passage film. Painted entirely on the 320×180
// pixel grid. The plates cache atmosphere and pigment, not motion: the dog,
// snow, window reflections, trees and steam have independent moving layers.
type C=CanvasRenderingContext2D;
type P=readonly [number,number];
const W=320,H=180;
const rect=(c:C,col:string,x:number,y:number,w=1,h=1)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
const cap=(x:number)=>Math.max(0,Math.min(1,x));
const rnd=(x:number,y:number,k=0)=>{let n=Math.imul(x^7127,1597334677)^Math.imul(y^71,3812015801)^Math.imul(k+17,2654435761);n=Math.imul(n^(n>>>16),2246822519);return ((n^(n>>>13))>>>0)/4294967296;};
const lerp=(a:number,b:number,q:number)=>a+(b-a)*q;
const smooth=(a:number,b:number,q:number)=>{const u=cap((q-a)/(b-a));return u*u*(3-2*u);};
function cloud(x:number,y:number,scale:number,key=0){
 const a=Math.floor(x/scale),b=Math.floor(y/scale),u=cap(x/scale-a),v=cap(y/scale-b),s=u*u*(3-2*u),t=v*v*(3-2*v);
 return lerp(lerp(rnd(a,b,key),rnd(a+1,b,key),s),lerp(rnd(a,b+1,key),rnd(a+1,b+1,key),s),t);
}
const plate=(w=W,h=H)=>{const d=document.createElement('canvas');d.width=w;d.height=h;const c=d.getContext('2d')!;c.imageSmoothingEnabled=false;return c;};
function poly(c:C,col:string,p:readonly P[]){
 c.fillStyle=col;const top=Math.floor(Math.min(...p.map(a=>a[1]))),bottom=Math.ceil(Math.max(...p.map(a=>a[1])));
 for(let y=top;y<bottom;y++){
  const ys=y+.5,out:number[]=[];
  for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i];
   if((a[1]>ys)!==(b[1]>ys))out.push(a[0]+(b[0]-a[0])*(ys-a[1])/(b[1]-a[1]));}
  out.sort((a,b)=>a-b);
  for(let i=0;i<out.length;i+=2){const a=Math.round(out[i]),b=Math.round(out[i+1]);if(b>a)c.fillRect(a,y,b-a,1);}
 }
}
function line(c:C,col:string,x0:number,y0:number,x1:number,y1:number,w=1){
 x0=Math.round(x0);x1=Math.round(x1);y0=Math.round(y0);y1=Math.round(y1);
 const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;
 c.fillStyle=col;let e=dx+dy;
 for(;;){c.fillRect(x0,y0,w,w);if(x0===x1&&y0===y1)break;const a=2*e;if(a>=dy){e+=dy;x0+=sx;}if(a<=dx){e+=dx;y0+=sy;}}
}
function ellipse(c:C,col:string,x:number,y:number,w:number,h:number){
 c.fillStyle=col;for(let j=Math.ceil(-h);j<=h;j++){const v=Math.round(w*Math.sqrt(Math.max(0,1-(j/h)**2)));
  if(v>0)c.fillRect(Math.round(x-v),Math.round(y+j),2*v+1,1);}
}
function sky(c:C,w:number,h:number,twilight:boolean){
 const img=c.createImageData(w,h),pix=img.data;
 const palette=twilight?[[66,89,116],[92,110,139],[120,130,151],[159,149,164],[189,167,175],[224,186,178],[239,200,180],[251,215,186]]:
   [[89,116,132],[107,135,150],[126,151,162],[153,171,174],[174,185,179],[205,196,177],[226,201,171],[232,208,177]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const flake=rnd(x,y,904),clouding=cloud(x*.76,y*3.1,19,32)*.38+cloud(x*.55,y*6,14,60)*.20;
  const near=twilight?cap(1-Math.hypot((x-217)*.57,(y-48)*1.48)/110):cap(1-(h-y)/h);
  const a=cap(y/(h-5)*.81+near*.13+clouding*.31)*7;
  const bayer=(x&1)*2+(y&1)+(x>>1&1)*.52+(y>>1&1)*.27;
  const idx=Math.min(7,Math.floor(a)+((bayer/3.85*.55+flake*.45)<a%1*.78?1:0)),col=palette[idx],k=(x+y*w)*4;
  const n=flake>.91?2:flake<.04?-2:0;
  pix[k]=col[0]+n;pix[k+1]=col[1]+n;pix[k+2]=col[2]+n;pix[k+3]=255;
 }
 c.putImageData(img,0,0);
}
function wisps(c:C){
 for(let i=0;i<68;i++){
  const x=rnd(i,80)*W,y=Math.round(17+rnd(i,80,2)*52),n=Math.round(2+rnd(i,80,6)*22);
  if(easeCloud(x,y)<.36)continue;
  const col=y>44?'#edc3af':y>31?'#c9a7a9':'#b298a4';
  c.globalAlpha=.16+rnd(i,80,7)*.30;
  rect(c,col,x,y,n);if(n>18)rect(c,col,x+n*.25,y+1,n*.47);
 }
 c.globalAlpha=1;
}
const easeCloud=(x:number,y:number)=>cloud(x*.8,y*3,40,9);
// Deliberately composed ridgelines: cut-out lit ribs, exposed dark gullies
// and discrete snow patches, not a row of repeated vector triangles.
const far:P[]=[[0,69],[17,56],[24,54],[41,34],[49,39],[63,53],[70,55],[92,37],[100,39],[110,27],[116,31],[124,31],[141,49],[152,52],[161,61],[174,56],[189,50],[207,55],[220,46],[244,63],[259,51],[270,40],[278,43],[296,59],[319,64],[321,105],[0,105]];
const middle:P[]=[[0,80],[16,71],[31,55],[44,50],[54,41],[63,45],[70,55],[91,69],[97,73],[116,72],[132,62],[147,56],[159,64],[169,65],[192,76],[207,67],[220,64],[238,45],[249,40],[260,45],[273,59],[284,64],[296,74],[321,73],[321,106],[0,106]];
const farSnow:readonly P[][]=[
 [[17,56],[41,34],[47,40],[52,49],[50,54],[43,45],[39,46],[36,55],[28,59],[29,54]],
 [[71,54],[93,37],[100,39],[110,27],[115,31],[119,31],[126,38],[138,45],[131,44],[121,39],[115,40],[110,35],[107,43],[103,42],[99,52],[91,46],[86,53]],
 [[171,56],[189,50],[209,56],[220,46],[232,55],[237,60],[224,53],[220,53],[214,60],[202,57],[195,57]],
 [[251,56],[258,51],[270,40],[278,43],[289,53],[284,51],[278,49],[277,53],[270,47],[268,48],[266,55],[262,53]],
];
const mids:readonly P[][]=[
 [[13,74],[31,55],[44,50],[54,41],[64,47],[76,59],[67,54],[61,54],[57,49],[54,48],[51,55],[43,56],[33,66],[24,72]],
 [[37,70],[45,62],[52,61],[54,56],[58,61],[65,62],[73,69],[66,67],[60,66],[63,73],[57,71],[55,69],[50,72],[45,73]],
 [[116,72],[132,62],[147,56],[154,61],[163,68],[155,65],[151,64],[147,62],[142,65],[137,64],[132,68],[124,69]],
 [[207,67],[220,64],[238,45],[249,40],[260,45],[271,57],[261,54],[253,49],[251,50],[249,47],[244,52],[239,53],[237,60],[232,61],[228,67],[219,70]],
 [[267,61],[280,63],[297,75],[288,71],[282,71],[279,68],[270,68]],
];
function range(c:C){
 poly(c,'#828fa4',far);
 for(const p of farSnow)poly(c,'#bfc4ce',p);
 poly(c,'#a4a8ba',[[21,60],[32,55],[39,46],[36,62],[22,77],[19,70]]);
 poly(c,'#a4a9bb',[[100,54],[106,43],[112,35],[112,53],[123,58],[127,66],[110,59]]);
 poly(c,'#737f99',[[112,33],[128,39],[144,53],[159,61],[140,57],[130,49],[121,50],[119,43]]);
 poly(c,'#a2aab9',[[223,51],[236,58],[240,63],[252,66],[253,73],[230,70]]);
 poly(c,'#65768f',middle);
 for(const p of mids)poly(c,'#a9b5c3',p);
 poly(c,'#c1c6c8',[[32,56],[43,51],[54,42],[57,44],[51,47],[49,53],[43,52],[34,62],[31,61]]);
 poly(c,'#c9c7c9',[[236,48],[244,43],[249,41],[258,45],[252,45],[249,45],[245,49],[241,50],[238,55],[234,55]]);
 poly(c,'#566a84',[[56,54],[61,58],[68,59],[84,71],[104,81],[83,80],[65,73],[64,67],[63,62],[57,62]]);
 poly(c,'#586b82',[[252,52],[257,56],[271,60],[280,69],[290,75],[269,74],[260,69],[257,61]]);
 // Exposed ribs and small crystalline breaks are sampled only on rock.
 const im=c.getImageData(0,0,W,90),d=im.data;
 for(let y=30;y<88;y++)for(let x=0;x<W;x++){
  const k=(x+y*W)*4,a=d[k],b=d[k+1],e=d[k+2];
  const rock=(a===101&&b===118&&e===143)||(a===86&&b===106&&e===132)||(a===130&&b===143&&e===164);
  if(!rock)continue;
  const ar=cloud(x-y*.70,y*5,12,17),note=rnd(x,y,74);
  if(ar>.63&&note>.17&&note<.44){d[k]+=10;d[k+1]+=10;d[k+2]+=8;}
  if(ar<.32&&note>.81){d[k]-=7;d[k+1]-=5;d[k+2]-=5;}
 }
 c.putImageData(im,0,0);
 for(let i=0;i<260;i++){
  const x=rnd(i,18,3)*W,y=52+rnd(i,8)*35;
  if(cloud(x,y,15,12)>.45&&y>65+x%48*.14)rect(c,rnd(i,12)<.5?'#8898aa':'#72859a',x,y,1+rnd(i,7,5)*4,1);
 }
}
// At each height the boughs fork asymmetrically, with broken snowy tips;
// there are separate light and shadow palettes for each apparent distance.
type Tree=[string,string,string,string];
const pineFar:Tree=['#566a80','#6c8191','#8c9ca5','#9dabb0'];
const pineMid:Tree=['#3d5469','#4f6779','#7f95a4','#b0bec3'];
const pineNear:Tree=['#2d4258','#435b71','#687e91','#b5bbbf'];
function cedar(c:C,x:number,y:number,h:number,k:number,p:Tree){
 if(h<4)return;
 const w=h*(.25+rnd(k,34)*.092),lean=(rnd(k,14)-.5)*h*.16;
 const top=x+lean;
 line(c,p[0],x,y,x+lean*.67,y-h,Math.max(1,Math.floor(h*.043)));
 const tiers=Math.max(3,Math.floor(h/5)),last=[0,0];
 for(let i=0;i<tiers;i++){
  const v=(i+1)/(tiers+1),cy=y-h+h*v,cx=x+lean*(1-v);
  const dl=w*(v*.8+.17)*(.68+rnd(k,i,4)*.43),dr=w*(v*.83+.17)*(.72+rnd(k,i,7)*.43);
  const ly=cy+h*.055+rnd(k,i,6)*h*.077,ry=cy+h*.045+rnd(k,i,8)*h*.076;
  poly(c,p[0],[[cx-1,cy-h*.18],[cx+1,cy-h*.16],[cx+dr*.45,cy+1],[cx+dr,ry],[cx+dr*.68,ry+1],
   [cx+dr*.49,ry+.1],[cx+dr*.37,ry+2],[cx+1,cy+2],[cx-dl*.34,ly+2],[cx-dl*.58,ly+.2],[cx-dl,ly+1],[cx-dl*.61,cy-.5],[cx-dl*.28,cy-2]]);
  line(c,p[1],cx-1,cy-1,cx+dr*.63,ry-1);
  line(c,p[1],cx-1,cy-1,cx-dl*.62,ly-1);
  if(rnd(k,i,15)>.18){line(c,p[2],cx+1,cy-2,cx+dr*.65,ry-2);if(h>18&&rnd(k,i,9)>.31)line(c,p[3],cx+dr*.26,cy,cx+dr*.68,ry-2);}
  if(rnd(k,i,11)>.43){line(c,p[2],cx-1,cy-2,cx-dl*.63,ly-2);if(h>19)rect(c,p[3],cx-dl*.45,ly-3,Math.max(1,dl*.30));}
  last[0]=dl;last[1]=dr;
 }
 rect(c,p[1],top-1,y-h+1,2,2);
 if(h>30){rect(c,p[2],x-1,y-5,1,3);rect(c,p[3],x-last[0]*.37,y-3,last[0]*.54);}
}
let winter:HTMLCanvasElement|undefined;
function winterPlate(){
 const c=plate();sky(c,W,96,true);wisps(c);
 ellipse(c,'#eecab6',217,41,20,20);ellipse(c,'#f9ddbd',217,42,16,16);ellipse(c,'#fff0cc',216,42,13,13);
 for(const [x,y,w] of [[191,38,19],[210,42,46],[195,48,31],[226,52,22],[190,53,34]]){c.globalAlpha=.47;rect(c,'#cdaba9',x,y,w);}
 c.globalAlpha=1;range(c);
 poly(c,'#a6b0bd',[[0,90],[45,88],[82,90],[113,88],[138,91],[172,86],[194,87],[217,85],[265,89],[320,86],[320,H],[0,H]]);
 // Thin, veiled spruce line remains violet in the distance; the nearer
 // banks separate into dark trunks and cold white snow faces.
 for(let i=0;i<107;i++){
  const x=i*3+rnd(i,34)*3,y=89+Math.sin(x*.025)*3+rnd(i,34,2)*3,h=4+rnd(i,34,3)*9;
  cedar(c,x,y,h,i+199,pineFar);
 }
 const iceMain:P[]=[[0,106],[27,102],[43,94],[67,95],[93,101],[117,94],[141,89],[176,88],[209,91],[234,96],[255,100],[277,97],[320,103],[320,H],[0,H]];
 poly(c,'#8eacbb',iceMain);
 for(let y=91;y<H;y++){
  const v=(y-91)/89;
  for(let i=0;i<24+Math.round(v*36);i++){
   const x=rnd(i,y,48)*W,n=1+rnd(i,y,49)*(4+v*13),q=rnd(i,y,51),f=cloud(x*.44,y*3,22,17);
   const sunStripe=Math.abs(x-(219-v*37))<28+v*9;
   const col=q>.959&&sunStripe?'#ead0bd':q>.81?'#b9c9cc':q>.57&&f>.45?'#a7c0c8':q>.34?'#809eaf':'#86a5b6';
   rect(c,col,x,y,n,1);
  }
 }
 poly(c,'#bfd1d4',[[38,101],[93,100],[116,95],[143,94],[155,99],[132,101],[115,105],[89,105],[69,108],[47,106]]);
 poly(c,'#b9cace',[[229,112],[256,108],[274,111],[271,114],[249,117],[232,116],[216,117]]);
 poly(c,'#a7c3ca',[[118,178],[165,164],[199,157],[216,154],[245,145],[236,153],[201,161],[180,169],[149,180]]);
 poly(c,'#a0bbc5',[[144,116],[151,113],[165,111],[179,111],[166,116],[149,119]]);
 for(const [x,y,w] of [[198,94,17],[192,96,44],[180,101,28],[186,102,39],[174,106,38],[175,111,51],[182,115,27],[203,119,42],[170,126,37]]){
  c.globalAlpha=.48;rect(c,'#e7cbba',x,y,w);c.globalAlpha=1;
 }
 // Stress cracks split and cross over older scars. Keep their geometry flat
 // against the river, lengthening as they come forward.
 const cracks:P[][]=[
  [[40,123],[62,119],[69,121],[78,116],[95,117],[106,110]],[[71,122],[85,124],[111,120]],[[114,129],[130,123],[141,125],[158,121],[172,121]],
  [[163,154],[190,145],[203,145],[221,137],[242,134],[266,137]],[[188,146],[191,140],[207,135]],
  [[68,173],[97,162],[115,164],[145,157],[155,154],[162,154]],[[103,164],[115,167],[131,165]],[[216,173],[246,162],[265,165],[281,160]],
  [[0,144],[26,140],[57,140],[69,135]],[[237,110],[253,105],[265,107],[278,104]],[[110,104],[127,103],[140,100]],
 ];
 for(const s of cracks)for(let i=1;i<s.length;i++){
  const a=s[i-1],b=s[i];line(c,'#607e9a',a[0],a[1]+1,b[0],b[1]+1);line(c,'#c3d6d5',a[0],a[1],b[0],b[1]);
 }
 const left:P[]=[[0,88],[24,91],[40,96],[48,101],[69,105],[65,111],[53,118],[40,121],[42,126],[61,130],[65,135],[43,139],[25,146],[31,151],[61,150],[79,153],[95,160],[104,165],[126,170],[130,176],[146,180],[0,180]];
 const right:P[]=[[320,89],[281,93],[268,98],[265,102],[279,107],[295,109],[297,115],[286,120],[264,123],[253,129],[256,136],[273,138],[278,146],[263,150],[245,153],[242,158],[253,164],[273,168],[280,175],[290,180],[320,180]];
 poly(c,'#607d95',left.map(([x,y])=>[x+4,y+3]));poly(c,'#607b94',right.map(([x,y])=>[x-4,y+4]));
 for(const p of [left,right])poly(c,'#c8d2cf',p);
 poly(c,'#e0dbd2',[[0,90],[25,94],[47,101],[68,104],[55,110],[35,108],[21,109],[10,115],[0,116]]);
 poly(c,'#d7dcda',[[0,123],[29,121],[42,121],[38,125],[31,128],[52,131],[61,134],[38,135],[13,139],[0,142]]);
 poly(c,'#deddd4',[[0,151],[23,150],[47,153],[52,153],[61,152],[81,156],[91,161],[76,161],[54,158],[38,160],[14,163],[0,167]]);
 poly(c,'#e0dcd3',[[264,100],[276,95],[295,93],[320,90],[320,109],[308,110],[291,105],[277,105]]);
 poly(c,'#d7d9d3',[[264,124],[286,121],[304,119],[320,115],[320,137],[300,139],[291,136],[273,136],[265,130]]);
 poly(c,'#dee1d5',[[248,155],[266,152],[273,147],[285,149],[298,148],[320,144],[320,163],[297,161],[279,163],[267,161],[253,160]]);
 // Delicate shadows and little shale/twig flecks are placed only on banks.
 function inside(x:number,y:number,p:P[]){let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],q=p[j];if((a[1]>y)!==(q[1]>y)&&x<(q[0]-a[0])*(y-a[1])/(q[1]-a[1])+a[0])b=!b;}return b;}
 for(let i=0;i<642;i++){
  const x=Math.floor(rnd(i,87)*W),y=Math.floor(92+rnd(i,79)*88);
  if(inside(x,y,left)||inside(x,y,right)){
   const q=rnd(i,5,4),col=q>.93?'#869cad':q>.67?'#a9b9be':q>.38?'#dce2dc':'#c3cec9';
   rect(c,col,x,y,1+Math.round(rnd(i,16,5)*(q>.86?4:2)));
  }
 }
 const leftForest=[[4,111,35],[12,111,26],[28,109,24],[35,107,18],[49,105,14],[57,105,10],[3,136,54],[18,135,46],[33,120,34],[23,150,22],[1,168,62],[41,155,28],[63,153,16]];
 const rightForest=[[320,116,45],[305,109,29],[294,101,21],[280,101,12],[274,102,9],[304,131,39],[319,152,52],[294,144,31],[282,146,23],[275,153,16],[317,174,68],[290,173,35]];
 for(const [j,[x,y,h]] of [...leftForest,...rightForest].entries()){
  const p=h>34?pineNear:pineMid;
  ellipse(c,'#9bafb9',x+5,y+1,h*.23,2+h*.06);cedar(c,x,y,h,j*171+10,p);
 }
 // Foreground, almost silhouetted. Snow piled on a snapped root catches
 // the same rim light that will match-cut to the bus window.
 poly(c,'#354759',[[0,156],[10,153],[15,156],[13,158],[18,159],[25,165],[28,166],[29,169],[18,167],[10,171],[0,168]]);
 poly(c,'#8fa2ad',[[0,155],[8,153],[13,154],[14,157],[20,159],[22,161],[15,162],[8,158],[0,161]]);
 poly(c,'#3b4e60',[[304,174],[312,168],[319,171],[320,180],[295,180],[301,177]]);
 return c.canvas;
}
function knopik(c:C,x:number,y:number,t:number){
 const a=Math.sin(t*7.7),bob=Math.abs(a)>.58?-1:0;
 c.save();c.translate(Math.round(x),Math.round(y+bob));
 const edge='#513d38',shadow='#875f46',fur='#bc8756',amber='#daa76a',cream='#f2d5a5',light='#ffe5bc';
 // Foot planted behind the body; curled tail breaks the left silhouette.
 line(c,edge,-3,-5,-4+a*3,0,3);line(c,shadow,-2,-5,-3+a*3,-1,2);
 poly(c,edge,[[-6,-15],[-10,-14],[-14,-17],[-14,-22],[-10,-23],[-7,-21],[-9,-19],[-5,-18],[-3,-15]]);
 poly(c,fur,[[-13,-22],[-10,-22],[-8,-21],[-10,-20],[-11,-18],[-8,-17],[-5,-17],[-6,-15],[-10,-16],[-13,-18]]);
 rect(c,light,-12,-22,2,2);
 poly(c,edge,[[-8,-16],[-5,-19],[3,-19],[8,-16],[7,-10],[5,-5],[-5,-4],[-8,-8]]);
 poly(c,fur,[[-6,-16],[6,-17],[7,-13],[5,-10],[5,-6],[-4,-5],[-7,-8]]);
 poly(c,cream,[[2,-17],[7,-14],[6,-11],[4,-9],[2,-10],[1,-14]]);
 rect(c,shadow,-6,-12,2,5);rect(c,amber,-4,-12,2,4);
 line(c,edge,2,-7,4-a*3,0,3);line(c,fur,3,-7,5-a*3,-1,2);rect(c,light,4-a*3,-1,2,1);
 line(c,edge,5,-12,8+a*2,-9,3);line(c,amber,5,-11,7+a*2,-9,2);
 // Pointed ears, cream cheek and round nose follow the Knopik winter rig.
 poly(c,edge,[[-9,-23],[-9,-29],[-7,-33],[-5,-33],[-2,-28],[3,-29],[6,-33],[8,-32],[9,-26],[11,-23],[11,-20],[14,-19],[14,-16],[11,-13],[6,-12],[-4,-14],[-8,-17]]);
 poly(c,fur,[[-8,-23],[-8,-28],[-6,-32],[-3,-27],[3,-28],[6,-32],[7,-31],[8,-26],[10,-23],[10,-18],[6,-14],[-3,-15],[-7,-18]]);
 poly(c,amber,[[-8,-24],[-6,-26],[-3,-25],[2,-27],[5,-26],[8,-29],[8,-24],[10,-21],[6,-20],[2,-21],[-2,-20],[-5,-18],[-7,-19]]);
 poly(c,cream,[[-7,-29],[-6,-31],[-4,-27],[-7,-26]]);
 rect(c,'#f3c089',6,-30,1,3);
 poly(c,cream,[[-1,-23],[7,-23],[9,-22],[9,-20],[12,-19],[13,-17],[10,-14],[6,-13],[-2,-16],[-5,-18],[-4,-21]]);
 rect(c,'#d7ad81',-4,-19,2,2);rect(c,light,7,-19,5,2);
 rect(c,edge,11,-19,3,2);rect(c,'#d9aa8a',12,-19);
 rect(c,'#463c39',5,-24,2,3);rect(c,'#fcf3d9',5,-24);rect(c,shadow,4,-25,2,1);
 if(Math.floor(t*9)%33===32)rect(c,shadow,5,-24,2,2);
 c.restore();
}
function riverShot(c:C,t:number){
 if(!winter)winter=winterPlate();
 c.drawImage(winter,0,0);
 const q=cap(t/5.15),x=119+95*q,y=135-34*q;
 // Old footprints shorten towards the dog and are partially ironed out by
 // windswept powder. The body reflection is faint, never another sprite.
 const a=Math.floor((x-118)/3.3);
 for(let i=0;i<Math.min(26,a);i++){
  const px=119+i*3.3,py=135-i*1.18+(i%2?1:-1);
  c.globalAlpha=.16+.44*i/26;rect(c,'#5f7c95',px,py,2+(i<8?1:0),1);rect(c,'#c7d7d4',px-1,py+1,2);
 }
 c.globalAlpha=.25;ellipse(c,'#5d7894',x+2,y,13,3);c.globalAlpha=.12;ellipse(c,'#7c8294',x+2,y+7,7,4);
 c.globalAlpha=1;
 for(let i=0;i<23;i++){
  const q=(t*(1.55+rnd(i,5,7)*.4)+rnd(i,6,9))%1;
  if(q>.72)continue;c.globalAlpha=(1-q)*.61;
  const px=x-6-q*(15+rnd(i,13)*27),py=y-1+q*5-Math.sin(q*Math.PI)*rnd(i,47)*9+rnd(i,42)*3;
  rect(c,i%3?'#d8e2dc':'#fff4e0',px,py,(i%7===0?2:1));
 }
 c.globalAlpha=1;knopik(c,x,y,t);
 for(let i=0;i<130;i++){
  const thick=rnd(i,18)>.82,k=thick?2:1,depth=.3+rnd(i,41)*.9;
  const x0=((rnd(i,15)*W+t*(2+10*depth)+Math.sin(t*.7+i)*2)%W+W)%W;
  const y0=(rnd(i,16)*177+t*(1.4+3.1*depth)+i%3*.4)%180;
  c.globalAlpha=(thick?.52:.29)*depth;
  rect(c,i%4?'#f8e9d8':'#d7e8eb',x0,y0,k,1);
  if(thick&&i%3===0)rect(c,'#e5e9dd',x0+1,y0+1,1);
 }
 c.globalAlpha=1;
}
const BUS_W=640;
type Bus={sky:HTMLCanvasElement;distant:HTMLCanvasElement;forest:HTMLCanvasElement;road:HTMLCanvasElement;frame:HTMLCanvasElement;cup:HTMLCanvasElement};
function busVista():Bus{
 const air=plate();sky(air,W,111,false);
 for(let i=0;i<43;i++){
  const x=rnd(i,25)*W,y=27+rnd(i,91)*48;
  air.globalAlpha=.35;rect(air,y<46?'#b9bec2':'#e6ccab',x,y,4+rnd(i,19)*40);
 }
 air.globalAlpha=1;
 const farStrip=plate(BUS_W,115);
 for(let x=0;x<BUS_W;x++){
  const theta=x/BUS_W*Math.PI*2;
  const hi=66+Math.round(9*Math.sin(theta*3+.4)+5*Math.sin(theta*8)+4*Math.cos(theta*14)+2*Math.sin(theta*31));
  const shading=Math.sin(theta*3)*7+Math.sin(theta*8-1)*3;
  const k=shading>.4?'#b6bfc1':'#9aaab6';
  rect(farStrip,k,x,hi,1,106-hi);rect(farStrip,'#d3d5ce',x,hi,1,4+rnd(x,23)*6);
  if(rnd(x,95)>.4&&hi<64)rect(farStrip,'#c4cbd0',x,hi+3,1,7+rnd(x,83)*8);
 }
 for(let i=0;i<164;i++){
  const x=i*3.96,h=4+rnd(i,8)*14,y=88+Math.sin(x/BUS_W*Math.PI*6)*4+rnd(i,9)*4;
  cedar(farStrip,x,y,h,i+67,pineFar);
 }
 const woods=plate(BUS_W,123);
 for(let x=0;x<BUS_W;x++){
  const a=x/BUS_W*Math.PI*2,y=93+Math.round(Math.sin(a*5)*3+Math.sin(a*11)*2);
  rect(woods,'#a4b5bc',x,y,1,123-y);
  rect(woods,'#d9ddd5',x,y,1,3+rnd(x,41)*5);
  if(rnd(x,19)>.82)rect(woods,'#9bacae',x,y+5+rnd(x,77)*18,3);
 }
 const treePalette:Tree=['#566e7b','#718792','#9eaeb0','#c3cbca'];
 for(let i=0;i<52;i++){
  const x=5+i*12.4+(rnd(i,91)-.5)*12,y=95+Math.sin(x/BUS_W*Math.PI*10)*3+rnd(i,89)*5,h=9+rnd(i,77)*29;
  if(rnd(i,58)>.14)cedar(woods,x,y,h,i+867,treePalette);
 }
 const road=plate(BUS_W,129);
 for(let x=0;x<BUS_W;x++){
  const a=x/BUS_W*Math.PI*2,y=107+Math.round(1.7*Math.sin(a*6)+2*Math.sin(a*13));
  rect(road,'#c7cfc9',x,y,1,129-y);rect(road,'#e4ded2',x,y,1,2+rnd(x,34)*3);
  if(rnd(x,59)>.61)rect(road,rnd(x,61)>.75?'#a6b0b1':'#d7dacf',x,y+5+rnd(x,109)*10,1+rnd(x,101)*5);
 }
 const closeTree:Tree=['#374858','#495e6d','#7c8e96','#bbc1be'];
 for(const [x,y,h,k] of [[48,115,41,97],[63,115,27,64],[222,116,53,43],[243,119,29,25],[361,114,42,12],[464,113,31,74],[557,113,53,43],[577,116,30,17]]){
  cedar(road,x,y,h,k,closeTree);
 }
 // Irregular roadside markers, snow-covered fence and distant power lines.
 for(const x of [154,297,526]){
  line(road,'#617581',x,117,x+2,49,2);line(road,'#9caaa8',x+1,114,x+3,50);
  rect(road,'#7f9095',x-4,54,10,2);rect(road,'#afb8ad',x-5,53,12,1);
  poly(road,'#95a6ac',[[x-36,53],[x+2,55],[x+61,48],[x+61,49],[x,56],[x-36,54]]);
 }
 for(let i=0;i<29;i++){const x=i*22+13;
  rect(road,'#6d8187',x,111,2,11);rect(road,'#b2b9b6',x+1,111,1,10);
  if(i%5!==4){line(road,'#889598',x,113,x+22,112);line(road,'#d5d3c7',x,112,x+22,111);}
 }
 return {sky:air.canvas,distant:farStrip.canvas,forest:woods.canvas,road:road.canvas,frame:busFrame(),cup:cupPlate()};
}
const windowHole:P[]=[[27,25],[33,17],[44,14],[267,14],[279,19],[285,29],[285,104],[281,115],[270,121],[41,121],[29,115],[22,104],[22,38]];
function busFrame(){
 const c=plate();
 rect(c,'#343039',0,0,W,H);
 poly(c,'#60504b',[[0,0],[320,0],[320,67],[290,54],[295,28],[282,8],[35,8],[15,26],[14,58],[0,71]]);
 poly(c,'#7b6256',[[0,9],[320,9],[320,19],[266,13],[39,13],[18,26],[10,56],[0,64]]);
 rect(c,'#544641',0,0,320,7);rect(c,'#9d7960',9,0,290,2);rect(c,'#b08a69',25,6,267,1);
 for(let i=0;i<90;i++)rect(c,i%2?'#8f6e5d':'#5a4846',rnd(i,112)*W,2+rnd(i,113)*9,1+rnd(i,17)*4);
 // Curved stamped-metal window surround, rubber seal and narrow glints.
 poly(c,'#987663',[[7,30],[14,13],[30,7],[277,7],[298,20],[308,37],[308,108],[299,126],[284,138],[28,139],[10,129],[0,112],[0,56]]);
 poly(c,'#b28a6b',[[11,32],[17,17],[32,11],[274,11],[293,22],[301,38],[301,108],[293,122],[278,131],[33,132],[15,123],[7,111],[6,55]]);
 poly(c,'#573c3b',[[19,29],[25,18],[39,12],[274,12],[286,18],[294,31],[294,105],[289,118],[278,126],[36,127],[21,119],[15,105],[15,42]]);
 poly(c,'#2d2930',[[23,27],[29,19],[39,15],[274,15],[283,21],[288,32],[288,104],[283,116],[276,122],[37,123],[25,118],[20,107],[20,38]]);
 for(const [x,y,ww] of [[34,10,223],[41,12,133],[40,127,226],[12,38,3],[291,45,2]]){
  rect(c,'#dec197',x,y,ww,1);
 }
 c.globalCompositeOperation='destination-out';poly(c,'#000000',windowHole);c.globalCompositeOperation='source-over';
 // Amber reflection in enamelled panel and dark seat surround.
 poly(c,'#433239',[[0,125],[17,130],[29,138],[81,141],[149,137],[222,136],[294,134],[320,128],[320,180],[0,180]]);
 poly(c,'#634842',[[0,133],[32,139],[76,143],[121,139],[230,139],[286,137],[320,131],[320,145],[290,149],[210,152],[71,156],[20,150],[0,144]]);
 poly(c,'#8e624e',[[0,136],[24,140],[63,144],[98,144],[112,141],[258,141],[292,137],[320,133],[320,137],[287,142],[225,147],[91,150],[47,147],[15,144],[0,142]]);
 poly(c,'#bd8860',[[9,137],[26,140],[67,143],[109,142],[146,141],[171,141],[179,143],[100,146],[58,145],[16,142]]);
 poly(c,'#694d46',[[0,152],[26,158],[70,160],[169,155],[250,150],[304,145],[320,147],[320,166],[284,172],[246,178],[69,179],[18,171],[0,170]]);
 // Patina is laid in discrete scratches and pinhead rivets, not blur.
 for(let i=0;i<312;i++){
  const x=rnd(i,64)*320,y=126+rnd(i,61)*53,q=rnd(i,64,5);
  if(y<134&&x>30&&x<273)continue;
  const col=y<147?q>.58?'#9b6f53':'#634944':q>.83?'#795343':'#514044';
  rect(c,col,x,y,1+(q>.85?3:rnd(i,29)>.67?1:0));
 }
 for(const [x,y] of [[11,133],[30,138],[53,143],[278,137],[298,132],[310,129],[6,35],[302,39],[12,65],[304,81],[20,111],[290,116]]){
  rect(c,'#3a3035',x-1,y,4,3);rect(c,'#a9886d',x,y,2,2);rect(c,'#ddba8b',x,y);
 }
 // Nearest seat piping and the small mesh of its worn fabric.
 poly(c,'#31303a',[[0,152],[14,151],[28,157],[42,174],[44,180],[0,180]]);
 poly(c,'#5c5260',[[0,155],[10,153],[22,158],[30,167],[31,172],[28,170],[21,163],[9,159],[0,159]]);
 poly(c,'#382f37',[[320,149],[306,147],[295,151],[281,164],[279,180],[320,180]]);
 poly(c,'#634d4b',[[320,149],[303,150],[294,156],[290,163],[297,157],[306,154],[320,155]]);
 for(let i=0;i<12;i++){
  line(c,'#735751',4+i*2,160+i%4,8+i*2,162+i%4);
  line(c,'#71564f',315-i*2,155+i%4,311-i*2,157+i%4);
 }
 // Pleated curtain on the window pillar; a rope around the middle and a
 // warm fringe catch the same key as the cup.
 poly(c,'#3f4348',[[292,0],[313,0],[310,25],[306,51],[306,72],[310,91],[311,119],[301,128],[296,114],[298,92],[296,72],[297,52],[294,23]]);
 poly(c,'#57605a',[[296,0],[302,0],[302,23],[301,49],[300,70],[304,92],[303,119],[300,120],[300,95],[299,73],[298,53],[298,24]]);
 poly(c,'#505651',[[309,0],[312,0],[307,38],[306,55],[307,69],[309,77],[304,75],[302,67],[304,45]]);
 poly(c,'#8c6b56',[[293,69],[299,67],[303,69],[307,69],[309,72],[304,75],[297,74],[294,73]]);
 rect(c,'#b49166',297,70,7);rect(c,'#d1a878',299,69,4);line(c,'#724d42',307,74,310,82,1);
 // A pull handle is almost lost in the upper dark.
 line(c,'#3b3339',260,0,261,8,2);line(c,'#40373a',273,0,272,8,2);line(c,'#2e2c36',260,9,272,9,2);
 rect(c,'#b38b68',263,9,7);
 return c.canvas;
}
function cupPlate(){
 const c=plate();
 c.globalAlpha=.31;ellipse(c,'#301e25',164,165,73,9);c.globalAlpha=1;
 // Ivory enamel chipped at the rim, with dark coffee, oxidized red paint,
 // a tea-gold reflection and a rolled metal handle that is actually hollow.
 poly(c,'#412f34',[[181,124],[193,124],[200,127],[203,132],[202,143],[199,148],[192,151],[184,150],[184,145],[194,145],[197,140],[197,133],[193,131],[185,132]]);
 poly(c,'#98584a',[[185,125],[193,125],[198,128],[200,132],[200,141],[197,145],[192,148],[186,148],[185,146],[192,146],[197,143],[198,133],[194,129],[187,130]]);
 poly(c,'#e1a172',[[189,126],[194,126],[198,130],[199,135],[197,133],[193,129],[190,129]]);
 poly(c,'#4e3535',[[130,123],[134,120],[145,117],[173,117],[185,120],[190,123],[189,151],[185,159],[179,163],[140,163],[133,160],[129,155],[128,128]]);
 poly(c,'#b86b52',[[130,125],[136,123],[184,122],[188,124],[187,150],[184,157],[178,160],[142,160],[136,157],[132,153]]);
 poly(c,'#d78d67',[[133,128],[139,128],[142,129],[145,145],[147,154],[143,157],[138,156],[135,152],[133,143]]);
 poly(c,'#99574a',[[176,129],[186,126],[186,147],[182,154],[176,157],[174,155],[175,149]]);
 poly(c,'#a85e4d',[[144,156],[156,158],[176,157],[180,154],[185,151],[183,156],[177,160],[145,160]]);
 // The tiny line near the base survives in the specular highlights.
 line(c,'#7f4e45',136,149,152,152);line(c,'#815045',152,152,176,151);line(c,'#845146',176,151,185,148);
 line(c,'#efad79',138,148,153,151);line(c,'#efad79',153,151,175,150);line(c,'#d98461',175,150,185,147);
 ellipse(c,'#9b6150',159,124,30,7);ellipse(c,'#ecc291',159,123,29,6);ellipse(c,'#ffe0ad',159,122,26,4.6);ellipse(c,'#563535',159,123,25,3.8);
 ellipse(c,'#866352',158,124,21,2.4);rect(c,'#ba8260',142,124,18);rect(c,'#dda378',144,123,11);rect(c,'#edc399',168,124,8);
 rect(c,'#fce5b5',138,119,10);rect(c,'#5d5050',139,119,2);rect(c,'#f5cb92',181,122,3);
 rect(c,'#edac76',139,133,2,11);rect(c,'#fac482',139,133,1,7);rect(c,'#f4af78',144,137,1,7);rect(c,'#f7b97e',140,149,2,1);
 for(const [x,y,a] of [[145,128,.7],[147,132,.3],[175,136,.5],[176,138,.77],[185,134,.86],[149,154,.5],[157,159,.6],[172,155,.54],[140,152,.9],[146,138,.7],[185,145,.5]]){
  c.globalAlpha=a;rect(c,'#f1ce9b',x,y,iwidth(x,y));c.globalAlpha=1;
 }
 // Knopik's flattened paws and forearms. Short shadows between the toes,
 // snow-pale tufts, and light from the cream wash along the upper edge.
 const dark='#5c423c',fur='#ad784f',warm='#cb9661',shine='#ebbb82',pale='#f1c891';
 poly(c,dark,[[56,180],[68,169],[81,163],[94,157],[108,148],[115,139],[116,133],[119,128],[124,127],[130,129],[132,134],[132,139],[135,140],[136,143],[134,148],[128,151],[124,155],[116,164],[103,171],[91,179],[88,180]]);
 poly(c,fur,[[59,180],[70,171],[82,165],[96,160],[108,151],[118,141],[118,135],[121,130],[125,129],[129,131],[130,136],[130,140],[133,142],[133,145],[127,148],[122,153],[115,161],[104,168],[90,178],[88,180]]);
 poly(c,warm,[[64,180],[72,171],[83,168],[96,161],[102,158],[108,151],[118,141],[121,134],[126,134],[129,137],[127,142],[129,144],[125,148],[119,150],[115,156],[107,160],[102,165],[93,168],[83,175],[80,180]]);
 poly(c,shine,[[74,174],[83,168],[98,161],[106,154],[112,151],[116,145],[119,139],[121,133],[126,132],[128,135],[123,139],[122,143],[116,150],[111,154],[101,159],[96,164],[87,168]]);
 poly(c,pale,[[120,132],[123,129],[127,131],[126,133],[123,135],[121,137],[119,136]]);
 line(c,dark,126,133,129,136);line(c,'#815745',128,139,131,141);rect(c,pale,130,142,2,2);
 rect(c,'#f9d4a0',124,131,3);rect(c,'#9b694c',123,135,2);rect(c,'#a67552',124,138,3);rect(c,'#ae8057',124,143,3);
 poly(c,dark,[[263,180],[248,170],[237,163],[224,156],[215,147],[207,142],[202,136],[201,132],[197,130],[192,130],[188,133],[186,137],[188,143],[187,147],[190,152],[195,154],[201,159],[209,168],[220,178],[222,180]]);
 poly(c,fur,[[259,180],[247,171],[235,165],[222,157],[214,150],[205,145],[201,138],[199,134],[196,132],[192,132],[190,136],[190,142],[189,146],[191,149],[197,153],[202,159],[211,167],[222,178],[223,180]]);
 poly(c,warm,[[253,180],[245,173],[234,169],[227,164],[220,161],[209,152],[203,145],[199,143],[197,137],[193,134],[192,139],[193,144],[192,146],[193,149],[198,151],[204,157],[212,163],[219,171],[237,180]]);
 poly(c,shine,[[238,173],[226,166],[219,161],[213,155],[209,154],[204,147],[200,144],[197,137],[193,135],[192,140],[196,144],[197,147],[201,150],[210,157],[219,165],[225,168],[237,176]]);
 poly(c,pale,[[192,133],[196,132],[198,135],[197,138],[194,137],[192,139],[190,137]]);
 line(c,dark,195,135,192,139);line(c,'#835341',193,141,189,145);rect(c,pale,190,146,3,2);
 rect(c,'#f6d29a',194,133,2);rect(c,'#a36d50',191,139,2);rect(c,'#a97655',191,143,3);rect(c,'#ac7854',195,150,3);
 for(const [x,y] of [[79,172],[85,168],[90,166],[97,165],[104,161],[110,153],[115,157],[119,147],[118,155],[127,144],
  [194,142],[196,149],[202,154],[205,151],[214,160],[211,162],[224,170],[228,167],[232,175],[244,177]]){
  rect(c,rnd(x,y,12)>.45?'#e6b07d':'#9e6d51',x,y,1+rnd(x,y,3)*2);
 }
 return c.canvas;
}
const iwidth=(x:number,y:number)=>1+Math.floor(rnd(x,y)*2);
function wrapImage(c:C,im:HTMLCanvasElement,x:number,y:number){
 const width=im.width,n=((Math.round(x)%width)+width)%width;
 c.drawImage(im,-n,y);
 if(width-n<W)c.drawImage(im,width-n,y);
}
let bus:Bus|undefined;
function busShot(c:C,t:number){
 if(!bus)bus=busVista();const b=bus;
 const sway=Math.round(Math.sin(t*5.7)*.72),hop=Math.round(Math.sin(t*8.6+.5)*.8);
 c.fillStyle='#ced0c1';c.fillRect(0,0,W,H);c.drawImage(b.sky,sway,hop);
 wrapImage(c,b.distant,130+t*10,hop);
 wrapImage(c,b.forest,296+t*33,hop);
 wrapImage(c,b.road,246+t*75,hop);
 // Glass reflections jump between different window layers: exterior streaks
 // move with the bus, but crystalline frost at the seal holds still.
 c.save();c.beginPath();c.moveTo(23,39);c.lineTo(30,21);c.lineTo(270,15);c.lineTo(284,25);c.lineTo(284,112);c.lineTo(269,121);c.lineTo(38,121);c.lineTo(23,108);c.closePath();c.clip();
 c.globalAlpha=.12;poly(c,'#ffe1b3',[[38,12],[64,12],[109,115],[86,122],[62,84]]);
 c.globalAlpha=.18;poly(c,'#e7e4c8',[[255,11],[278,12],[259,118],[254,120],[260,74]]);
 c.globalAlpha=.14;line(c,'#ffe1ba',73,19,116,110);line(c,'#ffe1ba',72,20,115,111);
 for(let i=0;i<204;i++){
  const y=16+rnd(i,92)*104,x=22+rnd(i,100)*262,q=cap(Math.abs(x-153)/128*.65+Math.abs(y-67)/55*.61-.19);
  if(rnd(i,92,5)<q*.57){c.globalAlpha=q*.53;rect(c,i%5?'#e3ddd0':'#b0bfc2',x,y,i%9===0?2:1);}
 }
 for(let i=0;i<42;i++){
  const y=24+rnd(i,91)*96,x=((rnd(i,81)*W-t*(18+rnd(i,9)*22))%W+W)%W;
  c.globalAlpha=.34+rnd(i,81,4)*.26;rect(c,i%4?'#f9ead9':'#c3d6d3',x,y,1+(i%11===0?2:0));
 }
 c.restore();c.drawImage(b.frame,0,0);
 const handX=Math.round(Math.sin(t*3.1)*1.12),handY=Math.round(Math.sin(t*7.7+.3)*.65);
 c.drawImage(b.cup,handX,handY);
 // Backlit steam: study its small break-up and widening as it moves upward.
 for(let i=0;i<4;i++)for(let j=0;j<18;j++){
  const u=(j/18+t*(.36+i*.038)+i*.194)%1;
  if(u>.84&&j%3===0)continue;
  const x=150+i*4.9+u*5+Math.sin(7*u+i*.9-1.6*t)*(1+7*u*u)+handX;
  const y=120-u*(27+i*3.4)+handY;
  const q=(1-u)*cap(u*9)*(.44+i*.061);
  if(j%3===0){c.globalAlpha=q*.37;rect(c,'#b4a9a0',x+1,y+1,2,2);}
  c.globalAlpha=q;rect(c,i%2?'#ffecd3':'#f3d9b8',x,y,i%3===0?2:1,2+(j%8===0?1:0));
 }
 c.globalAlpha=1;
}
export function drawPassageWinter(g:C,shot:number,t:number){
 g.save();g.imageSmoothingEnabled=false;
 const time=Number.isFinite(t)?Math.max(0,t):0;
 if(shot===0)riverShot(g,time);else busShot(g,time);
 g.restore();
}
