// Painted on the same integer grid as lab/art. Colour comes from planes and
// joined pixel clusters, not outlines traced over a high-resolution vector.
// Sprites are made once. The island renderer only selects a cel and blits.
type C=CanvasRenderingContext2D;
type Pt=[number,number];
// Independent of the browser and the beach WebGL atlas: the campaign's
// headless fixed-step tests also draw these same sprites against a Canvas sink.
function rng(seed:number){let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}
function px(c:C,col:string,x:number,y:number,w=1,h=1){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function oval(c:C,col:string,x:number,y:number,rx:number,ry:number){
 c.fillStyle=col;for(let i=-Math.floor(ry);i<=Math.floor(ry);i++){const w=Math.round(rx*Math.sqrt(Math.max(0,1-i*i/(ry+.36)**2)));c.fillRect(Math.round(x)-w,Math.round(y)+i,2*w+1,1);}
}
function line(c:C,col:string,x:number,y:number,xx:number,yy:number,w=1){
 const n=Math.max(1,Math.ceil(Math.max(Math.abs(xx-x),Math.abs(yy-y))));c.fillStyle=col;
 for(let j=0;j<=n;j++)c.fillRect(Math.round(x+(xx-x)*j/n),Math.round(y+(yy-y)*j/n),w,w);
}
const wood=['#462f38','#654039','#90563e','#b5754b','#d1985c','#edb77b','#ffe0a2'];
const iron=['#24394a','#34545b','#53716d','#81a295','#b9cead','#e8efd3'];
const sea=['#214956','#246772','#368c8d','#60b6a8','#9dd6bc','#dcf3cf'];
const red=['#612e3c','#88413c','#ac4d3c','#ce6447','#ed8b5c','#ffba7d'];
const ivory=['#736d67','#a89c83','#c6b99b','#dfd1af','#f3e7c5','#fff5d8'];
const rock=['#5f4b51','#80635c','#a08069','#c19b79','#ddbd95','#f9deb0'];
const moss=['#385b4d','#567645','#8b9b52','#bdc974'];
const cache=new Map<string,{canvas:HTMLCanvasElement;ox:number;oy:number}>();
function face(c:C,col:string,p:Pt[]){
 // A scanline fill avoids translucent Canvas diagonals, even before nearest-neighbour scaling.
 const lo=Math.min(...p.map(a=>a[1])),hi=Math.max(...p.map(a=>a[1]));c.fillStyle=col;
 for(let y=Math.ceil(lo-.5);y<hi-.5;y++){
  const yc=y+.5,xs:number[]=[];for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i];if((a[1]>yc)!==(b[1]>yc))xs.push(a[0]+(yc-a[1])/(b[1]-a[1])*(b[0]-a[0]));}
  xs.sort((a,b)=>a-b);for(let n=0;n+1<xs.length;n+=2){const l=Math.ceil(xs[n]-.5),r=Math.ceil(xs[n+1]-.5);if(r>l)c.fillRect(l,y,r-l,1);}
 }
}
function path(c:C,k:string,p:Pt[],n=1){for(let i=1;i<p.length;i++)line(c,k,...p[i-1],...p[i],n);}
function ring(c:C,x:number,y:number,r:number,deep=false){oval(c,wood[0],x+1,y+1,r+1,r);oval(c,deep?iron[2]:red[3],x,y,r,r);oval(c,deep?iron[0]:wood[1],x,y,r-2,r-2);if(!deep){for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]])px(c,ivory[4],x+dx*(r-2)-1,y+dy*(r-2),3,2);}else px(c,iron[3],x-r+1,y-2,1,3);}
function coil(c:C,x:number,y:number,r:number){
 for(let j=2;j>=0;j--){oval(c,wood[j===2?1:3],x,y+j,r-j,2);px(c,wood[5],x-r+2,y+j-1,r-2,1);}
 path(c,wood[2],[[x+r-1,y],[x+r+2,y+2],[x+r+7,y+2]]);}
function pile(c:C,x:number,y:number,h:number,w=6){
 px(c,wood[0],x-w/2,y-h,w,h+1);px(c,wood[3],x-w/2+1,y-h+1,w-3,h-2);
 px(c,wood[4],x-w/2+1,y-h+2,1,h-4);px(c,wood[2],x+1,y-h+4,1,h*.5);
 oval(c,wood[5],x-1,y-h,w/2,1);px(c,wood[1],x-1,y-h,2,1);
}
function crate(c:C,x:number,y:number,w=14,h=12){
 px(c,wood[1],x,y-h,w,h);for(let i=1;i<w-2;i+=4){px(c,wood[3+(i%3?0:1)],x+i,y-h+1,3,h-2);px(c,wood[2],x+i,y-4,2,1);}
 px(c,wood[4],x,y-h,w,2);px(c,wood[4],x,y-3,w,2);line(c,wood[5],x+1,y-3,x+w-3,y-h+2,2);
 for(const a of [1,w-3])for(const b of [y-h+1,y-2])px(c,wood[1],x+a,b);}
function windowPane(c:C,x:number,y:number,w:number,h:number,lit=false){
 px(c,wood[1],x-2,y-2,w+4,h+5);px(c,wood[4],x-2,y-2,2,h+4);px(c,wood[5],x-2,y-2,w+4,1);
 px(c,lit?'#e69b4c':sea[0],x,y,w,h);
 face(c,lit?'#ffd77e':sea[2],[[x+2,y+1],[x+w-1,y+1],[x+w-1,y+h*.38],[x+2,y+h*.65]]);
 line(c,lit?'#fff1a7':sea[4],x+2,y+h*.45,x+w*.42,y+1);
 px(c,wood[2],x+w*.48,y,2,h);px(c,wood[4],x-3,y+h+1,w+6,3);px(c,ivory[4],x-3,y+h+1,w+5);
}
function patchWall(c:C,x:number,y:number,w:number,h:number,p:string[],R:()=>number){
 px(c,p[1],x,y,w,h);
 for(let j=0;j<h;j+=5){const height=Math.min(5,h-j);
  px(c,p[2+(R()>.49?1:0)],x,y+j,w,height-1);px(c,p[4],x+1,y+j,w-2);
  if(w>12){const a=Math.floor(R()*(w-8));px(c,p[1],x+a+2,y+j+2,1+R()*5);if(R()>.52)px(c,p[4],x+a+6,y+j+2,2);}
 }
}
// The ridge runs left-to-right with depth back/right. Each row has a lip and
// staggered individual terracotta tiles, or continuous salt-streaked metal bays.
function roof(c:C,x:number,y:number,w:number,depth:number,rise:number,p:string[],tile:boolean,R:()=>number){
 const a=x+depth,b=x+w+depth;
 face(c,p[0],[[x-3,y-1],[a-1,y-rise-2],[b+2,y-rise-2],[x+w+2,y+3],[x-3,y+3]]);
 for(let j=0;j<rise;j++){
  const f=j/rise,l=Math.round(a-depth*f),yy=y-rise+j;
  px(c,p[2],l,yy,w);
  const phase=Math.floor(j/5)%2;
  for(let k=tile?-11:0;k<w;k+=tile?10:6){
   const start=Math.max(0,k+(tile?phase*5:0)),end=Math.min(w,k+(tile?phase*5+10:6));if(end<=start)continue;
   const seam=l+start,pick=(phase+Math.abs(k/2|0))%4;
   if(tile){px(c,p[(j%5===4)?1:pick===2?3:2],seam,yy,end-start);if(j%5===0)px(c,p[4],seam+1,yy,Math.max(1,end-start-3));if(j%5>1)px(c,p[1],seam+1,yy,1);}
   else{px(c,p[3],seam+1,yy,2);px(c,p[1],seam+4,yy,1);if(j<rise-2&&j%9!==4)px(c,p[4],seam,yy,1);}
  }
 }
 px(c,p[0],x-2,y,w+4,4);px(c,p[4],x-2,y,w+4,1);line(c,p[4],a,y-rise-1,b,y-rise-1,2);
 face(c,p[1],[[x+w,y],[b,y-rise-2],[b+9,y-rise+10],[b+5,y-rise+12],[x+w,y+3]]);
 path(c,p[3],[[x+w,y],[b,y-rise-2],[b+9,y-rise+10]]);
 for(let i=0;i<5;i++){const y1=2+R()*(rise-4),x1=x+depth*(1-y1/rise)+4+R()*(w-10);px(c,p[3],x1,y-rise+y1,2);}
}
const font:Record<string,string>={
 'К':'101101110101101','А':'010101111101101','С':'011100100100011','Ч':'101101011001001','Е':'111100110100111','Т':'111010010010010','В':'110101110101110','Р':'110101110100100','Г':'111100100100100','0':'111101101101111','4':'101101111001001','7':'111001010010010','М':'101111111101101','З':'110001010001110'
};
function lettering(c:C,word:string,x:number,y:number,ink:string){for(const ch of word){const glyph=font[ch];if(glyph)for(let i=0;i<15;i++)if(glyph[i]==='1')px(c,ink,x+i%3,y+Math.floor(i/3));x+=4;}}
function building(c:C,kind:string,v:number,lit:boolean){
 const booth=kind==='booth',works=kind==='workshop',salt=kind==='saltshed',w=booth?46:works?99:salt?73:[63,68,60,67][v%4];
 const x=-Math.round(w*.54),y=booth?-38:works?-48:salt?-36:[-43,-38,-49,-44][v%4],h=-y-9,dep=booth?9:15,R=rng(841+v*389+w);
 const wall=salt?ivory:works?sea:booth?sea:[ivory,sea,wood,ivory][v%4];
 const roofCol=salt?iron:works?iron:booth?(v===2?sea:red):[red,sea,red,iron][v%4];
 oval(c,'#37364134',5,4,w*.62,8);for(const pos of [x+3,x+w*.55,x+w-4])pile(c,pos,4,14,6);
 face(c,wood[1],[[x-3,-8],[x+w,-8],[x+w+dep,-16],[x+w+dep,-9],[x+w,0],[x-3,0]]);
 px(c,wood[4],x-3,-6,w+4,2);
 face(c,wall[1],[[x+w,y],[x+w+dep,y-10],[x+w+dep,-17],[x+w,-7]]);
 for(let i=0;i<h;i+=5)line(c,wall[2],x+w,y+i,x+w+dep-1,y+i-9);
 patchWall(c,x,y,w,h,wall,R);px(c,wall[0],x+w-2,y,2,h);
 px(c,wall[1],x,y,w,5);px(c,wood[4],x,-9,w,3);
 if(booth){
  windowPane(c,x+6,y+9,w-14,13,lit);px(c,wood[1],x+7,y+20,w-16,3);px(c,wood[5],x+3,y+23,w-7,3);px(c,ivory[4],x+3,y+23,w-7);
  px(c,wood[0],x+10,y-4,w-20,9);px(c,ivory[3],x+11,y-4,w-22,7);lettering(c,'КАССА',x+13,y-3,wood[1]);
  if(v%4===2){ // keeper's enamel pressure gauge and half-closed storm shutter
   px(c,wall[0],x+7,y+9,w-16,8);for(let n=0;n<3;n++)px(c,wall[3],x+7,y+9+n*3,w-16);
   oval(c,iron[0],x+w-7,y+24,4,4);oval(c,ivory[4],x+w-7,y+23,3,3);line(c,red[1],x+w-7,y+23,x+w-5,y+21);}
  // One side shutter folded against the weatherboards.
  px(c,sea[1],x+2,y+8,4,14);for(let z=0;z<12;z+=3)px(c,sea[4],x+2,y+8+z,4);
 }else{
  const doorX=works?x+9:salt?x+18:x+8+(v%2)*22;
  const dw=works?32:salt?35:13;
  px(c,wood[0],doorX-2,y+9,dw+4,h-7);px(c,wood[2],doorX,y+11,dw,h-10);
  if(works){for(let j=0;j<6;j++){px(c,iron[j<3?2:1],doorX,y+11+j*2,dw,2);px(c,iron[3],doorX,y+11+j*2,dw);}
   px(c,iron[0],doorX,y+24,dw,h-23);crate(c,doorX+2,-9,12,10);coil(c,doorX+24,-11,5);}
  else{for(let i=0;i<dw;i+=4){px(c,wood[3],doorX+i,y+10,2,h-10);}
   if(salt){line(c,wood[4],doorX+1,-9,doorX+dw-3,y+12,2);px(c,wood[0],doorX+dw/2,y+10,2,h-10);}
   else{px(c,sea[0],doorX+3,y+14,dw-6,9);px(c,sea[2],doorX+4,y+15,dw-8,3);px(c,ivory[2],doorX+dw-3,-16,2,2);}}
  if(!salt){const wx=works?x+w-39:v%2?x+4:x+w-27;windowPane(c,wx,y+11,works?22:14,12,lit);
   if(!works){for(const sx of [wx-5,wx+15]){px(c,wall[0],sx,y+10,4,14);for(let z=0;z<13;z+=3)px(c,wall[4],sx,y+10+z,4);}}
  }else{for(let i=0;i<3;i++){oval(c,ivory[0],x+w-9+i*4,-8-i%2*4,5,4);oval(c,ivory[3],x+w-11+i*4,-10-i%2*4,4,3);}}
  if(works){ring(c,x+w-8,y+22,5);crate(c,x+w-15,-2,15,12);}
 }
 // Raised porch and worn step; not an entire deck duplicate.
 for(let i=0;i<2;i++){const sx=booth?x+11:x+5;px(c,wood[1],sx-i*2,-4+i*3,booth?23:24,3);px(c,wood[5],sx-i*2,-4+i*3,booth?23:24);}
 roof(c,x-4,y-1,w+7,dep,booth?13:works?20:salt?18:22,roofCol,!salt&&!works&&!booth,R);
 if(booth){px(c,wood[1],x+10,y+1,w-19,9);px(c,ivory[3],x+11,y+1,w-21,7);lettering(c,'КАССА',x+13,y+2,wood[1]);}
 if(works||(!booth&&!salt&&v%2===0)){const cx=x+w*.68,cy=y-(works?19:21);px(c,iron[0],cx,cy-8,6,12);px(c,works?red[3]:wood[3],cx,cy-7,3,10);px(c,iron[0],cx-2,cy-10,9,3);px(c,iron[3],cx-2,cy-10,8);}
 if(!booth&&!salt&&!works){const ax=x+dep+2,ay=y-22;line(c,iron[1],ax,ay+2,ax,ay-9);line(c,iron[2],ax-4,ay-7,ax+4,ay-9);}
 if(booth&&v%4!==0){
  const sx=x+10;px(c,wood[1],sx,y+1,w-19,9);px(c,ivory[2],sx+1,y+1,w-21,7);
  if(v%4===2){px(c,sea[1],sx+3,y+1,19,6);lettering(c,'04',sx+12,y+2,ivory[4]);px(c,red[4],sx+5,y+2,3,4);
   const pole=x+w*.74;line(c,iron[0],pole,y-10,pole,y-25);line(c,iron[2],pole-5,y-23,pole+6,y-23);px(c,iron[0],pole+5,y-24,3,2);px(c,red[3],pole-6,y-24,4,2);}
  else{px(c,sea[1],sx+4,y+2,w-27,5);if(v%4===1){lettering(c,'07',sx+12,y+2,ivory[5]);for(let i=0;i<2;i++)px(c,ivory[2],sx+6,y+3+i*2,4);}
   else{px(c,ivory[4],sx+8,y+3,10,2);px(c,red[4],sx+16,y+2,3,3);}}
 }
 if(!booth&&!works&&!salt){
  const family=v%4;
  if(family===1){ // scalloped striped canvas on two brass knees, under the eave
   for(let j=0;j<7;j++){const xx=x+1+j*4,yy=y+13;face(c,j%2?ivory[4]:red[3],[[xx,yy],[xx+4,yy],[xx+2,yy+4],[xx-2,yy+4]]);
    px(c,j%2?ivory[2]:red[1],xx-2,yy+4,4,3);px(c,j%2?ivory[3]:red[3],xx-1,yy+7,2);}
   const x0=x+w-7;px(c,wood[2],x0,-23,10,18);for(let i=0;i<9;i+=3)px(c,wood[4],x0+i,-22,2,16);
   for(const yy of [-19,-10])px(c,iron[1],x0,yy,11,2);oval(c,wood[5],x0+5,-23,6,2);}
  else if(family===2){ // balcony where the fishers dry their nets
   const x0=x+w*.5;px(c,wood[2],x0,-12,28,5);px(c,wood[5],x0-1,-14,31,2);
   for(let j=0;j<7;j++){pile(c,x0+j*4,-12,9,2);if(j<6)line(c,sea[1],x0+j*4,-19,x0+j*4+4,-13);}
   px(c,wood[5],x0-1,-23,30,2);path(c,iron[1],[[x+2,y-14],[x+5,y-9],[x+13,y-7],[x+21,y-10]]);for(let j=0;j<3;j++){const xx=x+5+j*5;px(c,[sea[3],ivory[4],red[4]][j],xx,y-10,3,5);}}
  else if(family===3){ // small raised dormer breaks the plane of the blue roof
   const xx=x+w*.5,yy=y-14;face(c,ivory[2],[[xx-8,yy+3],[xx-8,yy-5],[xx-1,yy-12],[xx+8,yy-5],[xx+8,yy+3]]);
   px(c,iron[0],xx-4,yy-5,8,7);px(c,sea[3],xx-3,yy-4,3,3);path(c,red[0],[[xx-10,yy-4],[xx-1,yy-14],[xx+10,yy-5]],2);path(c,red[4],[[xx-10,yy-5],[xx-1,yy-14]]);
  }else{  // a wind-trained bougainvillea, climbing only the lee corner
   path(c,wood[2],[[x+w-3,-8],[x+w-5,-19],[x+w-3,-28],[x+w-9,y+7]]);
   for(let j=0;j<14;j++){const xx=x+w-4+(j%3-1)*3-(j<4?3:0),yy=-11-j*1.6;
    px(c,moss[0],xx-1,yy,4,2);px(c,moss[2],xx-2,yy-1,3,2);if(j%3===0){px(c,'#b03a52',xx+1,yy-2,3,3);px(c,'#ff836e',xx,yy-3,2);}}}
 }
 if(works){ // salvaged tyre, a hanging block, a winch repair bench and oil tin
  const xx=x+50;px(c,wood[1],xx,-15,22,6);px(c,wood[5],xx-1,-16,24,2);for(const q of [xx+1,xx+18])px(c,wood[2],q,-10,3,7);
  px(c,red[3],xx+2,-21,5,5);px(c,iron[4],xx+3,-22,3);path(c,iron[2],[[xx+9,-18],[xx+16,-19],[xx+18,-21]],2);
  ring(c,x+3,-10,5,true);px(c,iron[1],x+41,y+4,1,16);oval(c,iron[0],x+41,y+20,3,3);}

}
function lighthouse(c:C,night:boolean){
 // Faceted bands wrap continuously around the masonry, with the brightest stone
 // on the seaward (left) face and a cooler, salt-stained shaded face at right.
 const R=rng(1917);oval(c,'#3739473d',9,4,36,7);
 const widths=(y:number)=>Math.round(22+(y+119)/119*9+(y>-11?2:0));
 for(let y=-119;y<=0;y++){
  const w=widths(y),p=(y>-91&&y<-67)||(y>-42&&y<-32)?red:ivory;
  for(let x=-w;x<=w;){const side=x/w;
   const band=side<-.96?1:side<-.65?3:side<-.12?4:side<.38?3:side<.76?2:side<.96?1:0;
   let end=x+1;while(end<=w&&Math.floor((end+w)/5)===Math.floor((x+w)/5)&&end-x<3)end++;
   px(c,p[band],x,y,end-x);x=end;}
  if((y+120)%6===5){px(c,p[2],-w+1,y,9+R()*3);px(c,p[1],w*.25,y,w*.55);px(c,p[2],-3,y,5+R()*4);}
  else if((y+120)%6%2===0){const seam=(Math.floor((y+120)/6)%2)*6;for(let x=-w+3+seam;x<w-2;x+=13){if(R()>.22)px(c,p[x>w*.3?1:2],x,y,1,1+R()*2);}}
  if(R()>.7){const x=-w+4+R()*(w+6);px(c,p[3],x,y,R()*3+1);}
 }
 for(let i=0;i<2;i++){const y=[-96,-62][i],x=i?7:-8;px(c,ivory[0],x-1,y,7,10);px(c,iron[0],x,y,5,8);px(c,sea[3],x+1,y+1,2,4);px(c,ivory[4],x-2,y+9,9,2);}
 // Arched keeper's door, raised landing, little brass plate and stair returns.
 oval(c,ivory[1],-6,-21,9,7);px(c,ivory[1],-15,-22,19,23);oval(c,wood[1],-6,-20,7,6);px(c,wood[1],-13,-20,15,20);
 for(let x=-11;x<=-2;x+=3)px(c,wood[3],x,-21,2,20);px(c,wood[5],-4,-10,2,2);
 for(let n=0;n<3;n++){px(c,ivory[0],-16-n*2,-2+n*2,22+n*4,2);px(c,ivory[3],-16-n*2,-3+n*2,22+n*4);}
 px(c,wood[0],10,-16,8,7);px(c,red[3],11,-15,6,5);px(c,ivory[4],12,-14,3);
 // Cornice, cast corbels, outside gallery and safety rail.
 for(const x of [-21,-13,-5,4,12,19])face(c,ivory[1],[[x,-121],[x+5,-121],[x+3,-113],[x,-112]]);
 for(const [y,w,col] of [[-124,57,iron[0]],[-123,55,iron[2]],[-120,49,ivory[2]],[-118,47,ivory[4]]] as const)px(c,col,-w/2,y,w,2);
 px(c,iron[0],-20,-151,40,28);px(c,iron[2],-18,-149,36,24);
 const lens=night?['#a77a4f','#e6ac58','#ffda7c','#fff4ba']:['#417a85','#68aaac','#a6d9c7','#e7f2ce'];
 for(let i=0;i<4;i++){const xx=-17+i*9;px(c,lens[i===0?2:i===3?0:1],xx,-147,8,19);path(c,lens[i===3?1:3],[[xx,-136],[xx+6,-144]]);px(c,iron[1],xx+7,-148,2,21);}
 oval(c,lens[2],0,-137,5,8);for(let y=-142;y<-130;y+=3)px(c,lens[3],-4,y,8,1);
 for(const x of [-28,-20,-12,-4,4,12,20,27]){px(c,iron[0],x,-132,2,10);px(c,iron[3],x,-132,1,7);}
 px(c,iron[0],-29,-133,58,2);px(c,iron[4],-29,-134,55);px(c,iron[1],-29,-128,58);
 // Ribbed copper cap shaped to match the polygonal lantern room, not a triangle.
 face(c,red[0],[[-25,-150],[-21,-155],[-12,-161],[-5,-165],[5,-165],[16,-160],[24,-153],[25,-150]]);
 face(c,red[3],[[-23,-152],[-16,-158],[-5,-164],[1,-164],[-4,-152]]);
 face(c,red[2],[[-3,-152],[1,-164],[5,-164],[15,-152]]);
 path(c,red[4],[[-22,-153],[-17,-157],[-9,-160],[-3,-164]]);path(c,red[1],[[4,-164],[11,-160],[18,-153]]);
 px(c,red[0],-24,-152,49,3);px(c,red[4],-24,-152,47);px(c,iron[1],-1,-175,3,11);oval(c,ivory[2],0,-167,2,2);
 path(c,iron[1],[[-7,-172],[6,-172],[9,-174]]);face(c,red[3],[[-8,-175],[-3,-172],[-8,-170]]);
}
// Three working skiffs, each drawn around the same existing mooring anchor.
function inletSkiff(c:C,v:number){
 const family=v%3,R=rng(5653+family*5119),ink=[red,sea,wood][family];
 const hull:Pt[][]=[
  [[-42,-16],[-34,-22],[-13,-24],[13,-25],[32,-23],[44,-27],[40,-15],[29,-6],[13,-1],[-20,1],[-37,-4]],
  [[-43,-22],[-26,-26],[-8,-24],[23,-21],[39,-19],[42,-14],[35,-4],[14,2],[-15,0],[-32,-7]],
  [[-40,-17],[-31,-23],[-12,-23],[15,-21],[38,-23],[43,-17],[37,-7],[23,-1],[-20,1],[-34,-6]],
 ];
 const deck:Pt[][]=[
  [[-39,-16],[-33,-21],[-11,-23],[13,-24],[30,-22],[42,-25],[34,-16],[24,-13],[1,-10],[-26,-11]],
  [[-40,-21],[-25,-25],[-8,-23],[23,-20],[38,-18],[40,-14],[29,-10],[3,-10],[-22,-13]],
  [[-38,-17],[-30,-22],[-11,-22],[15,-20],[36,-22],[40,-17],[31,-12],[10,-10],[-21,-11]],
 ];
 const rv=family===1?-1:1;
 oval(c,'#20485440',2,5,39,7);oval(c,'#25636c52',5,4,34,4);
 const H=hull[family],D=deck[family];
 face(c,wood[0],H);
 face(c,ink[2],[[H[0][0]+2,H[0][1]+2],[H[1][0],H[1][1]+3],[-15,-16],[18,-15],[H[5][0]-2,H[5][1]+2],[34,-7],[22,-3],[-18,-1],[-35,-5]]);
 face(c,ink[1],[[-40,-10],[-23,-7],[-2,-7],[24,-10],[40,-19],[34,-8],[25,-4],[12,-2],[-16,0],[-34,-4]]);
 path(c,ink[4],[[-39,-13],[-26,-10],[-10,-9],[16,-10],[29,-13],[40,-20]]);
 path(c,ink[3],[[-36,-9],[-22,-6],[0,-5],[20,-7],[30,-10]]);
 for(let j=0;j<20;j++){const x=Math.round(R()*62-33),y=Math.round(-5+R()*3-Math.abs(x)*.065);if(R()<.78)px(c,R()<.37?ink[4]:ink[1],x,y,1+Math.round(R()*2));}
 face(c,wood[1],D);
 face(c,wood[3],D.map(([x,y])=>[x*.87,y*.83-3] as Pt));
 path(c,wood[5],D.slice(0,6));path(c,ivory[4],D.slice(5).concat([D[0]]));
 path(c,wood[2],D.slice(5).map(([x,y])=>[x,y+2] as Pt));
 for(let j=0;j<5;j++){const x=-24+j*11;line(c,wood[5],x+4,-20+(family===1?j*.45:0),x,-13);line(c,wood[1],x+2,-19+(family===1?j*.45:0),x-1,-12);}
 if(family===0){
  face(c,wood[1],[[-15,-22],[-5,-22],[-8,-10],[-19,-10]]);face(c,ivory[2],[[-14,-23],[-6,-23],[-8,-14],[-16,-14]]);
  path(c,ivory[4],[[-14,-23],[-6,-23],[-8,-15]]);px(c,red[1],-12,-19,3,2);
  face(c,'#b4663f',[[4,-19],[17,-20],[20,-15],[18,-12],[5,-13],[2,-16]]);px(c,'#dda767',5,-20,11,3);px(c,wood[0],9,-17,2,4);px(c,ivory[3],10,-16,3,2);
  px(c,wood[1],31,-22,5,5);px(c,'#e3ac63',31,-24,5,4);px(c,'#ffecaa',32,-24,2,2);
  lettering(c,'Р7',12,-9,ivory[4]);
 }else if(family===1){
  const mesh:Pt[]=[[-24,-22],[-12,-26],[-2,-24],[3,-18],[-3,-13],[-12,-14],[-20,-16]];
  face(c,iron[0],mesh);face(c,sea[1],mesh.map(([x,y])=>[x*.94,y*.85-2] as Pt));
  for(let j=0;j<7;j++){const x=-20+j*3,y=-20+Math.abs(j-2)*.7;
   path(c,j%2?iron[3]:sea[2],[[x,y],[x+5,y+5],[x+8,y+5]]);px(c,ivory[3],x,y-2,2,2);}
  path(c,wood[4],[[7,-26],[12,-22],[29,-11]],2);px(c,iron[1],27,-13,4,4);
  ring(c,18,-6,4,true);ring(c,30,-8,3,true);px(c,ivory[3],-33,-19,3,1);
 }else{
  crate(c,-5,-12,14,9);crate(c,8,-13,11,7);face(c,sea[0],[[-10,-17],[-5,-24],[10,-24],[18,-21],[20,-15],[6,-17]]);
  face(c,sea[2],[[-8,-18],[-5,-23],[9,-23],[17,-20],[15,-18],[5,-20]]);
  path(c,sea[3],[[-5,-22],[2,-22],[8,-21],[17,-19]]);path(c,ivory[3],[[-1,-23],[2,-18],[1,-15]]);path(c,wood[0],[[12,-22],[15,-18],[14,-15]]);
  coil(c,-22,-15,6);px(c,red[4],33,-14,3,2);
 }
 const sx=rv*-30,sy=family===1?-21:-16;
 px(c,wood[1],sx-2,sy-2,5,3);px(c,iron[3],sx-2,sy-3,5,1);
 path(c,wood[3],[[sx-1,sy],[sx-7*rv,sy+8],[sx-13*rv,sy+13]]);path(c,ivory[2],[[sx-1,sy],[sx-7*rv,sy+7],[sx-13*rv,sy+12]]);
}
function vessel(c:C,v:number,ferry:boolean,lit:boolean){
 const R=rng(73+v*89),w=ferry?63:44,h=ferry?11:7;
 oval(c,'#21475540',4,4,w-2,7);
 // Tapered hull sections bow up, overlap the keel and introduce a shallow sheer.
 for(let x=-w;x<=w;x++){
  const u=(x+w)/(2*w),t=2*u-1,bulge=Math.pow(Math.max(0,1-t*t),.6);
  const top=Math.round(-9-4*t*t+(ferry?0:2*t)),bottom=Math.round(top+3+h*bulge),ink=ferry?sea:[red,sea,wood][v%3];
  px(c,iron[0],x,top,1,bottom-top+1);px(c,ink[u<.19||u>.87?1:2],x,top+1,1,Math.max(1,bottom-top-2));
  if(bottom-top>5)px(c,ferry?red[3]:ink[4],x,top+2,1,2);if(bottom-top>8)px(c,ink[1],x,bottom-3,1,2);
  if(x%11===3&&bulge>.4)px(c,ivory[2],x,top+5);
 }
 const edge:Pt[]=[[-w,-13],[-w+10,-19],[-w*.57,-21],[w*.66,-21],[w-7,-18],[w,-14],[w-8,-10],[-w*.43,-8],[-w+9,-10]];
 face(c,wood[1],edge);face(c,wood[4],[[-w+2,-13],[-w+13,-18],[-w*.6,-20],[w*.65,-20],[w-8,-17],[w-3,-14],[w-10,-12],[-w*.43,-10],[-w+8,-11]]);
 for(let x=-w+12;x<w-6;x+=8){line(c,wood[2],x+4,-18,x,-11);px(c,wood[5],x+1,-12,2);}
 path(c,ivory[3],[[-w,-13],[-w+9,-10],[-w*.43,-8],[w-10,-10],[w,-14]]);
 if(ferry){
  // Passenger cabin, captain's wheelhouse, cream skylights, riveted funnel and fenders.
  patchWall(c,-33,-34,62,18,ivory,R);
  for(let i=0;i<6;i++)windowPane(c,-28+i*9,-31,5,8,lit);
  face(c,ivory[1],[[29,-34],[37,-37],[37,-20],[29,-16]]);px(c,iron[0],31,-31,3,7);
  roof(c,-36,-35,66,8,5,sea,false,R);patchWall(c,-12,-46,25,11,ivory,R);
  for(const x of [-10,-2,6]){px(c,sea[0],x,-44,5,6);px(c,sea[3],x,-44,3,2);}
  px(c,red[1],-15,-48,32,3);px(c,red[4],-15,-48,31);
  px(c,iron[0],17,-51,7,13);px(c,red[3],18,-49,5,5);px(c,ivory[2],18,-44,5,2);px(c,iron[2],16,-52,9,2);
  for(const x of [-49,46]){px(c,iron[1],x,-25,2,10);px(c,ivory[4],x,-25,1,8);}
  pile(c,-42,-17,20,3);path(c,iron[2],[[-42,-37],[-20,-25],[-14,-24]]);face(c,red[4],[[-41,-35],[-31,-33],[-41,-30]]);
  for(const x of [-41,33]){line(c,wood[3],x,-20,x+2,-6);ring(c,x+2,-6,4,true);}
  ring(c,24,-24,5);lettering(c,'ЧЕТВЕРГ',-16,-7,ivory[4]);coil(c,47,-15,4);
 }else{
  // Each working skiff has ribs, thwarts, a pair of oars and a distinct load.
  face(c,wood[1],[[-w+9,-14],[-w+20,-18],[w-11,-18],[w-6,-15],[w-15,-13],[-w+17,-12]]);
  for(const x of [-24,-6,14]){line(c,wood[5],x+5,-18,x,-12,3);line(c,wood[3],x+5,-16,x,-11);}
  if(v%3===2){coil(c,-14,-13,7);crate(c,15,-14,11,8);}
  else if(v%3===1){for(let j=0;j<4;j++)path(c,iron[j%3+1],[[-17,-17],[-12+j,-23+j],[0+j*2,-19],[7+j,-14]]);}
  path(c,wood[1],[[-24,-27],[-17,-23],[21,-8]],2);path(c,wood[5],[[-23,-27],[-17,-23],[21,-8]]);
  face(c,wood[4],[[14,-12],[21,-10],[25,-7],[23,-6],[14,-9]]);
  px(c,iron[1],-29,-18,2,4);px(c,iron[3],-30,-18,3);
 }
}
function outcrop(c:C,v:number,cairn:boolean){
 const R=rng(v*193+461);const chunks=cairn?5:3;
 function boulder(cx:number,base:number,w:number,h:number,kind:number){
  const shift=Math.round((R()-.55)*w*.32),top=base-h,flat=.38+R()*.17;
  for(let j=0;j<=h;j++){
   const u=j/h,q=u<.3?flat+(1-flat)*(u/.3):u>.83?1-((u-.83)/.18)*.23:1;
   const a=Math.round(cx-w*q+shift*(1-u)+Math.sin(j*.55+kind)*1.1),b=Math.round(cx+w*q*.9+shift*(1-u)+Math.cos(j*.46)*1.3);
   const slit=Math.round((b-a)*(.45+.12*Math.sin(kind+u*2))),slab=Math.round((b-a)*(.27+.04*Math.cos(u*2)));
   px(c,rock[u>.9?0:1],a,top+j,b-a+1);
   px(c,rock[u<.16?5:u<.37?4:3],a+1,top+j,slit);
   px(c,rock[u<.18?4:u<.38?3:u>.85?1:2],a+slit,top+j,slab);
   if(u>.3&&u<.86){const grain=R();if(grain>.28)px(c,rock[grain>.72?3:1],a+2+R()*(b-a-4),top+j,1+R()*4);}
   if(j===Math.round(h*.58)||j===Math.round(h*.77))px(c,rock[1],a+slit*.44,top+j,slit*(.45+R()*.4));
  }
  // Slanting beds, angular flecks, salt crystals and pockets of lichen
  // are laid in clusters across each face instead of uniform stipple.
  for(let n=0;n<Math.max(3,Math.floor(w*h/18));n++){
   const j=2+R()*(h-5),u=j/h,lim=u<.3?flat+(1-flat)*u/.3:u>.83?1-((u-.83)/.18)*.23:1;
   const xx=cx+shift*(1-u)+(R()*1.55-.82)*w*lim,yy=top+j,sun=xx<cx+shift*.4;
   if(n%7===0){line(c,rock[sun?4:2],xx,yy,xx+2+R()*3,yy-1);px(c,rock[sun?5:3],xx,yy-1,2);}
   else if(n%3===0){px(c,rock[sun?2:1],xx,yy,2+R()*4);px(c,rock[sun?4:2],xx+1,yy+1,2);}
   else px(c,rock[sun?4:2],xx,yy,R()*2+1);
  }
  path(c,rock[1],[[cx+shift*.5,top+h*.31],[cx-2,top+h*.43],[cx+1,top+h*.5],[cx,top+h*.65]]);
  px(c,rock[4],cx+shift+2,top+h*.22,4);px(c,rock[5],cx-w*.25+shift,top+1,4);
 }
 oval(c,'#443e4632',5,4,cairn?17:47,cairn?3:7);
 if(cairn){let y=2;for(let i=0;i<chunks;i++){const w=17-i*2.7;boulder((R()-.5)*8,y,w,5+(i<2?2:0),i);y-=i<2?6:4;}return;}
 // Hand-composed families: split L outcrop, rounded ledge, tall chimney or twin stack.
 const groups=[[[11,-3,31,33],[-20,1,25,17],[34,3,12,12]],[[-13,0,34,25],[20,1,23,21],[31,2,14,9]],
 [[-15,-1,18,39],[10,2,31,23],[-36,3,11,11]],[[15,-2,23,33],[-18,1,25,29],[0,4,16,12]]][v%4];
 for(const [x,y,w,h] of groups)boulder(x,y,w,h,v+x);
 for(let i=0;i<5;i++){const x=-47+R()*95,y=4+R()*3;oval(c,rock[1],x,y,2+R()*3,1);px(c,rock[4],x-2,y-1,3);}
 for(let i=0;i<5;i++){const x=-28+R()*25,y=-1+R()*4;line(c,moss[1],x,y,x-2,y-4-R()*2);px(c,moss[3],x-3,y-5,2);}
}
function spar(c:C,a:Pt,b:Pt,w:number,metal=false){
 const p=metal?iron:wood;line(c,p[0],...a,...b,w+1);line(c,p[2],...a,...b,w-1);line(c,p[4],...a,...b);
}
function gear(c:C,k:string,v:number,phase:number,lit:boolean){
 const pulse=Math.sin(phase*Math.PI/4),R=rng(v*197+213);
 if(k==='market'){
  oval(c,'#37363f32',3,4,36,6);for(const x of [-25,24]){pile(c,x,2,47,5);pile(c,x+6,-7,42,3);}
  patchWall(c,-29,-14,59,12,wood,R);px(c,wood[1],-33,-15,66,4);px(c,wood[5],-33,-17,66,3);
  for(let n=0;n<3;n++){const x=-30+21*n;crate(c,x,-16,19,7);for(let z=0;z<6;z++){const a=x+3+(z%3)*5,b=-21-(z>2?3:0)+R()*2,p=n===0?red:n===1?moss:wood;oval(c,p[1],a,b,3,2);px(c,p[n===1?3:4],a-2,b-2,3);px(c,p[2],a,b-3);}}
  const shade=v%2?sea:red;
  for(let i=0;i<8;i++){const x=-33+i*8,p=i%2?ivory:shade;face(c,p[3],[[x,-43],[x+8,-43],[x+17,-55],[x+9,-55]]);line(c,p[4],x,-44,x+9,-55);px(c,p[1],x,-44,8,7);px(c,p[3],x,-44,7,5);px(c,p[3],x+1,-39,5,2);}
  line(c,wood[4],-24,-56,39,-56,2);return;
 }
 if(k==='gate'){
  for(const x of [-36,36]){oval(c,'#3b414133',x+3,4,12,4);px(c,ivory[0],x-8,-4,17,8);px(c,ivory[3],x-8,-5,17,3);px(c,iron[0],x-5,-82,11,80);px(c,iron[2],x-4,-80,6,75);px(c,iron[4],x-4,-78,2,71);
   for(const y of [-70,-45,-18]){px(c,iron[1],x-6,y,13,4);px(c,iron[4],x-4,y+1,2);px(c,iron[3],x+3,y+1);}}
  for(let x=-38;x<35;x+=12){spar(c,[x,-78],[x+11,-89],2,true);spar(c,[x+1,-89],[x+11,-78],1,true);}
  for(const y of [-91,-79]){px(c,iron[0],-46,y,93,4);px(c,iron[3],-46,y,91);}
  px(c,wood[2],-12,-93,24,7);px(c,ivory[3],-11,-93,22,5);for(let i=0;i<5;i++)line(c,wood[1],-10+i*4,-89,-7+i*4,-93);
  px(c,iron[1],-5,-79,10,6);line(c,iron[1],0,-74,0,-49);path(c,iron[2],[[0,-49],[-3,-46],[-1,-43],[3,-43],[5,-46]],2);return;
 }
 if(k==='goal'){
  for(let n=0;n<8;n++){const x=-26+n*7;path(c,'#c7c7a8',[[x,-30],[x+8,-22],[x+11,0]]);}
  for(let y=-23;y<1;y+=5)line(c,'#dad8b9',-20+(y+23)*.2,y,34+(y+23)*.2,y);
  path(c,iron[1],[[27,-30],[39,-21],[39,3],[27,0]],2);path(c,ivory[1],[[-28,1],[-28,-32],[27,-32],[27,1]],4);path(c,ivory[5],[[-28,0],[-28,-32],[27,-32],[27,0]],2);
  for(const x of [-28,27])for(let y=-28;y<1;y+=12)px(c,red[3],x,y,3,4);return;
 }
 if(k==='sleeve'){
  px(c,ivory[1],-6,-3,13,5);pile(c,0,0,47,4);oval(c,iron[2],1,-49,2,2);
  for(let i=0;i<5;i++){const x=3+i*6,y=-46+i*.6+pulse*i*.56,yy=-46+(i+1)*.6+pulse*(i+1)*.56,hh=5-i*.62;
   face(c,i%2?ivory[2]:red[3],[[x,y-hh],[x+6,yy-hh+.5],[x+6,yy+hh-.5],[x,y+hh]]);line(c,i%2?ivory[5]:red[4],x,y-hh,x+5,yy-hh+.5);}
  path(c,iron[1],[[0,-48],[3,-51],[3,-41],[0,-46]]);return;
 }
 if(k==='beacon'||k==='lantern'){
  const high=k==='beacon',y=high?-26:-9;oval(c,'#293c4740',2,3,high?8:15,3);
  if(high){px(c,iron[0],-4,-27,9,29);px(c,sea[2],-3,-26,5,26);px(c,sea[4],-3,-26,1,24);px(c,ivory[2],-4,-16,8,3);}
  else{px(c,wood[1],-13,-1,26,6);px(c,wood[5],-13,-2,26,2);}
  px(c,iron[0],-7,y-14,15,16);px(c,lit?'#ecc673':sea[3],-5,y-12,11,12);px(c,lit?'#fff5b4':sea[5],-4,y-11,4,7);
  for(const x of [-5,0,5])px(c,iron[1],x,y-13,1,13);px(c,iron[2],-8,y,17,3);face(c,iron[1],[[-9,y-14],[-5,y-18],[4,y-18],[9,y-14]]);px(c,iron[3],-5,y-18,9);
  path(c,iron[1],[[-3,y-17],[-3,y-23],[-1,y-25],[2,y-25],[4,y-23],[4,y-17]]);return;
 }
 if(k==='bench'){
  oval(c,'#363e3e32',3,4,23,4);for(const x of [-18,16]){spar(c,[x,-18],[x+2,1],3,true);spar(c,[x,-7],[x-3,2],2,true);}
  for(let j=0;j<2;j++){px(c,wood[1],-24,-22+j*5,49,4);px(c,wood[4],-24,-22+j*5,49,2);for(const x of [-19,18])px(c,iron[1],x,-21+j*5);}
  face(c,wood[3],[[-25,-8],[-19,-12],[26,-12],[22,-7]]);px(c,wood[5],-24,-8,47,2);px(c,wood[1],-24,-6,47,2);return;
 }
 if(k==='door'){pile(c,-12,1,35,3);pile(c,12,1,35,3);patchWall(c,-10,-33,21,29,wood,R);px(c,wood[1],-13,-36,28,4);px(c,wood[5],-13,-36,27);px(c,sea[1],-8,-29,16,15);px(c,ivory[3],-6,-27,11,8);line(c,red[3],-2,-20,1,-26,2);px(c,wood[5],7,-10,2);return;}
 if(k==='buoy'||k==='bollard'){
  if(k==='bollard'){oval(c,iron[1],0,1,8,3);px(c,iron[0],-4,-11,9,13);px(c,iron[2],-3,-9,4,10);oval(c,iron[0],0,-11,7,3);oval(c,iron[3],-1,-12,6,2);px(c,iron[4],-4,-13,4);coil(c,2,2,6);return;}
  oval(c,'#b3efdb89',1,3,11,2);oval(c,red[0],0,0,7,3);
  for(let i=0;i<13;i++){const w=2+Math.floor(i*.38),p=i>4&&i<8?ivory:red;px(c,p[1],-w,-13+i,w*2+1);px(c,p[3],-w,-13+i,w);px(c,p[4],-w+1,-13+i,2);}
  px(c,iron[0],-1,-19,3,7);px(c,ivory[4],-2,-19,4,2);return;
 }
 if(k==='net'){
  for(const x of [-25,25])pile(c,x,1,x<0?35:41,4);
  const pts=(j:number,i:number):Pt=>[-24+i*4.8+Math.sin(j*.8+i)*.7,-34-i*.47+4*Math.sin(i*Math.PI/10)+j*4+(j%2&&i%2?.8:0)];
  for(let i=0;i<10;i++)for(let j=0;j<5;j++){const a=pts(j,i);if((i+j)%2===0){path(c,wood[j<2?4:3],[a,pts(j+1,i+1)]);path(c,wood[2],[pts(j,i+1),pts(j+1,i)]);}}
  for(let i=0;i<10;i++){path(c,wood[4],[pts(0,i),pts(0,i+1)]);if(i%2===0){const [x,y]=pts(0,i);oval(c,red[2],x,y,2,2);px(c,red[4],x-1,y-1,2);}}
  coil(c,-22,2,6);return;
 }
 if(k==='wheel'||k==='winch'||k==='pump'){
  const high=k!=='winch',y=high?-18:-10,r=high?11:8;
  oval(c,'#34404239',1,3,18,4);px(c,iron[0],-15,-4,30,7);px(c,iron[3],-15,-5,30,2);
  px(c,iron[1],-7,y-3,14,Math.abs(y));px(c,iron[2],-6,y-2,8,Math.abs(y)-3);
  if(!high){for(let i=0;i<6;i++)px(c,i%2?wood[4]:wood[2],-17+i*3,-14,3,8);coil(c,-13,1,7);}
  if(k==='pump'){px(c,sea[0],-14,-29,27,19);px(c,sea[3],-13,-28,25,4);for(let i=0;i<3;i++)px(c,iron[4],-11+i*3,-22,2);px(c,iron[0],10,-22,2,2);}
  oval(c,red[1],0,y,r+1,r+1);oval(c,red[3],0,y-1,r,r);oval(c,iron[1],0,y,r-2,r-2);
  for(let a=0;a<5;a++){const n=a*Math.PI*2/5+v*.45;line(c,red[4],0,y,Math.cos(n)*(r-2),y+Math.sin(n)*(r-2),2);}
  oval(c,wood[0],0,y,3,3);px(c,ivory[3],-1,y-1,3,2);return;
 }
 if(k==='crane'){
  oval(c,'#37404135',7,3,28,6);px(c,ivory[0],-16,-5,32,8);px(c,ivory[3],-17,-6,32,4);
  for(const x of [-8,6])spar(c,[x,0],[x,-72],4,true);
  for(let y=0;y>-72;y-=12){spar(c,[-6,y],[6,y-11],2,true);px(c,iron[2],-6,y-10,15);}
  spar(c,[-23,-73],[44,-98],4);spar(c,[-22,-66],[44,-94],3);for(let i=0;i<7;i++){const x=-20+i*9,y=-72-i*3.4;line(c,wood[4],x,y+6,x+6,y-2,2);}
  {patchWall(c,-18,-64,21,17,sea,R);windowPane(c,-15,-62,9,7);px(c,iron[1],-20,-66,25,3);}
  px(c,iron[0],-8,-83,9,14);path(c,iron[1],[[-23,-76],[-2,-91],[43,-98]]);path(c,iron[1],[[42,-95],[42,-42],[39,-39],[36,-40],[36,-43]],2);
  return;
 }
 if(k==='post'||k==='peg'){pile(c,0,1,k==='peg'?11:20,k==='peg'?4:6);px(c,lit?ivory[4]:red[3],-3,k==='peg'?-8:-16,6,4);if(v)face(c,lit?wood[5]:red[4],[[3,-19],[14,-16],[3,-12]]);return;}
 if(k==='raft'||k==='rack'||k==='plank'||k==='worktable'){
  const w=k==='raft'?108:k==='rack'?74:k==='worktable'?83:26,h=k==='raft'?63:k==='plank'?14:18;
  if(k==='worktable')for(const x of [-w*.39,w*.37])pile(c,x,9,18,5);
  for(let y=-h/2;y<h/2;y+=5){const x=-w/2+Math.floor(R()*2);px(c,wood[1],x,y,w,5);px(c,wood[R()>.4?3:4],x,y,w-1,4);px(c,wood[5],x+1,y,w*.55);px(c,wood[2],x+R()*w*.65,y+2,3+R()*6);
   for(const x2 of [-w/2+4,w/2-5])px(c,wood[1],x2,y+2,1,1);}
  if(k==='raft'){for(const x of [-w/2+6,w/2-8]){px(c,wood[2],x,-h/2,4,h);for(let yy=-h/2;yy<h/2;yy+=3)line(c,wood[5],x,yy+1,x+3,yy);}}
  return;
 }
 if(k==='roofstep'){roof(c,-14,-2,27,6,10,red,true,R);pile(c,12,6,8,3);return;}
 if(k==='freight'){if(v===0){patchWall(c,-10,-15,21,17,sea,R);px(c,ivory[3],-8,-12,17,10);path(c,wood[2],[[-8,-12],[0,-6],[8,-12]]);px(c,red[2],4,-11,3,3);}
  else if(v===1){crate(c,-12,1,24,10);for(let i=0;i<3;i++){const x=-7+i*7,y=-9-i%2*2;oval(c,wood[2],x,y,4,6);oval(c,wood[5],x-1,y-1,3,5);px(c,ivory[3],x-2,y-2,3);}}
  else{oval(c,iron[1],0,1,7,2);px(c,iron[3],-6,-14,12,15);px(c,ivory[4],-5,-14,3,13);px(c,wood[4],-6,-8,12,5);oval(c,iron[1],0,-15,7,2);px(c,iron[4],-3,-16,7);}return;}
}
function dockhand(c:C,v:number){
 // Iva wears an orange headscarf; Run's peaked cap has a dark visor. Other
 // deckhands wear the same faded work clothes, not coloured marker rectangles.
 const woman=v===0,p=v===0?sea:v===1?iron:wood,hat=woman?red:iron,skin=['#784a40','#ad6c4a','#d99365','#f1b58a'];
 oval(c,'#37373f42',1,2,11,3);
 for(const x of [-6,3]){px(c,iron[0],x,-9,5,11);px(c,iron[2],x+1,-9,2,7);px(c,wood[0],x-1,0,7,3);px(c,wood[3],x-1,0,3);}
 face(c,p[1],[[-7,-23],[-1,-25],[5,-24],[9,-19],[7,-9],[-7,-8],[-9,-17]]);
 face(c,p[3],[[-6,-22],[-2,-23],[2,-22],[0,-10],[-5,-10]]);px(c,wood[1],-6,-10,13,2);px(c,ivory[2],0,-10,3);
 for(const side of [-1,1]){const x=side<0?-9:7;px(c,p[2],x,-20,4,8);px(c,ivory[2],x,-13,4,2);px(c,skin[1],x,-11,3,6);px(c,skin[3],x,-11,2,4);}
 px(c,wood[0],-5,-31,11,12);px(c,skin[1],-4,-30,10,9);px(c,skin[2],-4,-30,7,7);px(c,skin[3],-2,-30,4,4);
 px(c,wood[0],3,-27,2);px(c,skin[1],5,-25,2,2);px(c,wood[2],1,-22,4);px(c,skin[1],-1,-23,3,3);
 if(woman){face(c,hat[2],[[-7,-28],[-7,-31],[-3,-35],[3,-35],[7,-32],[8,-29],[1,-31],[-3,-29],[-4,-26]]);px(c,hat[4],-3,-34,6);face(c,hat[3],[[-6,-30],[-9,-27],[-9,-21],[-5,-26]]);}
 else{face(c,hat[1],[[-6,-29],[-6,-32],[-3,-34],[4,-34],[7,-32],[7,-29]]);px(c,hat[3],-4,-33,8);px(c,hat[0],-5,-30,14,2);px(c,ivory[2],0,-32,2);}
}
function machine(c:C,k:string,v:number,lit:boolean){
 if(k==='keeper'){
  // Two split timber frames leave the central play area readable.
  for(const x of [-117,117]){pile(c,x,-10,65,8);spar(c,[x,-60],[x+(x<0?15:-15),-76],4);}
  for(let x=-124;x<124;x+=24){px(c,wood[0],x,-79,24,7);px(c,wood[3],x,-78,23,4);px(c,wood[5],x,-79,22);px(c,wood[2],x+5,-76,5);}
  patchWall(c,-27,-50,55,40,sea,rng(404));px(c,wood[0],-22,-47,43,33);for(let y=-46;y<-14;y+=4){px(c,iron[1],-21,y,41,3);px(c,iron[3],-21,y,40);}
  px(c,wood[1],23,-32,5,16);px(c,wood[5],23,-31,3,7);roof(c,-29,-50,56,6,9,red,false,rng(451));return;
 }
 if(k==='lock'){
  for(const y of [-67,53]){px(c,iron[0],13,y,16,19);px(c,iron[2],14,y+1,13,16);px(c,iron[4],14,y+1,12,2);px(c,iron[3],16,y+5,3,2);}
  const h=lit?16:110;px(c,wood[1],17,-53,8,h);
  for(let i=0;i<h;i+=7){px(c,wood[3],18,-53+i,6,Math.min(6,h-i));px(c,ivory[2],18,-53+i,5);}
  px(c,iron[0],-15,-9,24,16);px(c,iron[2],-14,-9,21,3);oval(c,wood[0],-3,-14,14,14);oval(c,wood[4],-4,-15,13,13);oval(c,iron[0],-3,-14,11,11);
  for(let i=0;i<8;i++){const a=i*.79;px(c,ivory[3],-3+Math.cos(a)*9,-14+Math.sin(a)*9);}return;
 }
 if(k==='cleat'){oval(c,iron[0],1,2,13,4);oval(c,iron[2],0,0,13,4);px(c,iron[0],-4,-11,9,12);px(c,iron[3],-3,-10,4,9);px(c,iron[1],-10,-13,20,5);px(c,iron[4],-10,-13,19);coil(c,7,3,5);return;}
 if(k==='gauge'){patchWall(c,-11,-24,24,26,wood,rng(401));px(c,wood[0],-13,-26,28,4);line(c,ivory[5],-10,-15,11,-16,3);line(c,iron[1],-9,-11,8,-12);return;}
}
// Salt-worn cedar, enamel and paper. Keep the existing interaction anchor.
function arrivalNotice(c:C,lit:boolean){
 oval(c,'#654c3e37',6,1,25,4);oval(c,'#52423e40',-13,1,5,3);oval(c,'#52423e40',16,0,6,3);
 for(const [x,y] of [[-16,3],[13,1]]){
  pile(c,x,y,40,6);px(c,wood[2],x-2,y-13,2,7);px(c,wood[5],x-2,y-8,1,5);
 }
 face(c,wood[0],[[-25,-45],[17,-45],[23,-40],[21,-14],[-22,-12],[-25,-16]]);
 face(c,wood[3],[[-23,-43],[17,-43],[21,-39],[19,-16],[-22,-14]]);
 path(c,wood[6],[[-23,-42],[16,-42],[20,-38]]);path(c,wood[1],[[20,-37],[19,-16],[-21,-14]]);
 for(const [x,y] of [[-20,-41],[-20,-18],[17,-35],[17,-18]]){px(c,iron[0],x,y,2,2);px(c,ivory[2],x,y,1,1);}
 face(c,wood[2],[[-17,-36],[8,-37],[12,-34],[12,-19],[-17,-17]]);
 face(c,lit?'#e4be84':'#f5e1b5',[[-16,-35],[7,-36],[10,-32],[10,-20],[-16,-18]]);
 face(c,ivory[1],[[5,-36],[10,-34],[10,-30],[6,-32]]);
 px(c,iron[1],-15,-34,2,1);px(c,iron[1],5,-34,2,1);
 px(c,'#39736e',-13,-31,10,2);px(c,'#b2604a',-3,-31,7,2);
 for(let j=0;j<3;j++){px(c,ivory[1],-13,-28+j*3,9-(j%2)*2);px(c,iron[2],-2+j%2,-28+j*3,6-j);}
 px(c,red[0],-21,-44,34,8);px(c,red[3],-21,-44,33,1);px(c,red[1],-20,-43,32,5);
 lettering(c,'ЧЕТВЕРГ',-18,-43,ivory[4]);px(c,wood[0],-19,-45,1,1);px(c,wood[0],10,-45,1,1);
 path(c,iron[0],[[16,-37],[15,-24],[15,-14]]);px(c,sea[3],15,-31,2,4);px(c,red[4],15,-24,2,3);
 ring(c,16,-12,3,true);path(c,wood[3],[[16,-12],[21,-7],[19,-2],[14,2]]);px(c,wood[5],20,-6,1,2);
 px(c,ivory[3],21,2,4,2);px(c,ivory[5],22,1,2,1);px(c,red[3],21,3,2,1);
}
function paint(c:C,k:string,v:number,f:number,night:boolean){
 if(['house','booth','saltshed','workshop'].includes(k))building(c,k,v,night);
 else if(k==='tower')lighthouse(c,night);
 else if(k==='boat')inletSkiff(c,v);
 else if(k==='ferry')vessel(c,v,true,night);
 else if(k==='landing-sign')arrivalNotice(c,night);
 else if(k==='bluff'||k==='cairn')outcrop(c,v,k==='cairn');
 else if(k==='dockhand')dockhand(c,v);
 else if(['keeper','lock','cleat','gauge'].includes(k))machine(c,k,v,night);
 else gear(c,k,v,f,night);
}
const bounds:Record<string,[number,number,number,number]>={
 tower:[84,191,39,180],booth:[86,75,37,62],house:[119,99,51,87],saltshed:[129,83,56,70],workshop:[158,101,67,86],
 ferry:[145,76,71,57],boat:[103,48,51,32],'landing-sign':[64,56,29,48],bluff:[113,68,56,54],cairn:[56,48,28,37],gate:[116,112,54,99],crane:[92,120,31,105],
 market:[96,76,45,64],goal:[82,51,36,39],sleeve:[51,66,8,56],raft:[120,80,60,40],rack:[84,33,42,18],worktable:[96,44,48,25],keeper:[259,105,129,93],lock:[64,151,23,75],
};
const animated=new Set(['sleeve']);
export function drawKordaStructure(c:C,k:string,variant:number,time:number,night=false){
 const v=Math.abs(Math.trunc(variant))%12,t=Number.isFinite(time)?time:0;
 const fr=animated.has(k)?Math.floor(t*4+v)%8:0;
 const light=night&&['house','booth','workshop','tower','ferry','boat','beacon','lantern','post','peg','lock','landing-sign'].includes(k);
 const bob=k==='buoy'?Math.round(Math.sin(t*1.9+v)*1.5):k==='boat'||k==='ferry'?Math.round(Math.sin(t*1.6+v)*1.3):0;
 if(typeof document==='undefined'){c.save();c.translate(0,bob);paint(c,k,v,fr,light);c.restore();return;}
 const key=k+':'+v+':'+fr+':'+Number(light);let a=cache.get(key);
 if(!a){const [w,h,ox,oy]=bounds[k]??[76,76,36,59],canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d');if(!g)return;g.translate(ox,oy);paint(g,k,v,fr,light);a={canvas,ox,oy};cache.set(key,a);}
 c.imageSmoothingEnabled=false;c.drawImage(a.canvas,-a.ox,-a.oy+bob);
}
