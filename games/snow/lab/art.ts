import {type Ctx,box,oval,line} from './ground';
import {abs,clamp,cos,floor,max,min,PI,rng,round,sin,TAU} from './math';
import type {Atlas} from './batch';
import type {PropKind} from './world';

export const fabrics=[['#b33c40','#f45147','#ff8270'],['#117282','#18b7bd','#4ad8cd'],['#ed862d','#ffb632','#ffe286']];
const bark=['#543a3b','#915038','#be7340','#ebaa61','#ffcf80'];
const greens=['#134342','#17614b','#198453','#42a747','#83c63e','#b9d951','#e7e971'];
const leafSets=[
  ['#103f43','#115347','#247346','#43953d','#83bd3f','#c3dc5c'],
  ['#143844','#125048','#156853','#258c5e','#4eba68','#9edc79'],
  ['#133645','#135050','#217953','#529e46','#9dca4a','#d7ec68'],
  ['#163e40','#315b37','#548331','#88b43b','#c4d64c','#fff58f'],
];
function bush(c:Ctx,variant:number){
  const R=rng(variant*302+122);
  const family=variant%4;
  const leaf=(x:number,y:number,dx:number,dy:number,width:number,arch:number,k:number)=>{
    const tint=leafSets[(family+(R()>.84?1:0))%4];
    const len=max(4,Math.ceil(Math.hypot(dx,dy)));
    const shape=family===1?.71:family===3?1.24:.98;
    for(let i=0;i<=len;i++){
      const t=i/len,bend=arch*sin(PI*t);
      const tx=x+dx*t,ty=y+dy*t-bend;
      const vy=dy-arch*PI*cos(PI*t),inv=1/max(1,Math.hypot(dx,vy));
      const nx=-vy*inv,ny=dx*inv;
      const w=sin(PI*t)**shape*width;
      const hole=family===1&&i%5===1&&i>len*.35;
      for(let j=-Math.ceil(w);j<=Math.ceil(w);j++){
        const along=abs(j);
        if(hole&&along>1&&j*dx>0)continue;
        const light=ny*j<0||abs(ny)<.2&&j<0;
        const color=along>=w+.4?k:light?k+2:k+1;
        const shade=clamp(color+(t>.68?1:0)-(t<.22?1:0),0,5);
        box(c,tint[shade],tx+nx*j,ty+ny*j,2,2);
      }
    }
    for(let i=0;i<len*.89;i++){
      const t=i/len,px=x+dx*t,py=y+dy*t-arch*sin(PI*t);
      box(c,tint[i<len*.35?k+1:k+3],px,py);
      if(i%5===2&&width>3&&i>len*.32)line(c,tint[k+2],px,py,px+dx*.17,py-2);
    }
    if(dx<0)box(c,tint[k+3],x+dx,y+dy,2);
  };
  oval(c,'#37333039',3,2,18,5);
  oval(c,'#143541',0,-2,12,5);
  // Rosettes, waxy split leaves, low ground cover and thin dune grass.
  const dense=family===2?3:1;
  for(let n=0;n<dense;n++){
    const bx=dense===1?0:(n-1)*11,by=dense===1?0:R()*3;
    const h=(family===3?14:family===2?11:19)*(.79+R()*.48);
    const count=family===3?17:family===2?7:10;
    for(let j=0;j<count;j++){
      const side=j%2?1:-1,level=floor(j/2)/floor(count/2);
      const len=h*(.68+R()*.5),angle=(level+R()*.22)*1.61;
      const width=(family===2?2:family===3?1:family===1?4.3:3)*(.7+R()*.6);
      leaf(bx+side*2,by,sin(angle)*side*len,-cos(angle)*len,width,(3+level*5)*R()+2,j<3?0:j<6?1:2);
    }
  }
  if(variant%3===1||variant===8)for(let i=0;i<2+variant%3;i++){
    const x=round(R()*23-13),y=round(-R()*10-4);
    const pink=variant%2===0;
    for(let j=0;j<5;j++){
      const u=x+cos(1.26*j)*2.4,v=y+sin(1.26*j)*2.1;
      oval(c,pink?'#982650':'#bd3628',u,v,1.8,1.7);
      oval(c,pink?'#fd5976':'#ff6234',u,v-1,1.6,1.4);
      box(c,pink?'#ffac95':'#ffa646',u-1,v-2,2);
    }
    box(c,'#ffb52e',x-1,y-1,3,2);box(c,'#ffeb79',x,y-2,2);
    line(c,'#ffdb68',x,y,x+2,y-3);box(c,'#fff2ab',x+2,y-4,2,2);
  }
}
function palm(c:Ctx,variant:number){
  const R=rng(variant*1177+65);
  const handed=variant%2?1:-1,h=64+variant*6;
  const trunk=(t:number)=>handed*(t*t*27-10*sin(t*PI));
  const radius=(t:number)=>round(6.6-3.1*t+max(0,4-44*t)+max(0,t-.86)*10);
  const bands=['#412e35','#6c4033','#915637','#b46d41','#cb8b4e','#e7ac65','#ffd684'];
  // Rows follow the curved trunk. The scars wrap under the lit face.
  for(let i=0;i<=h;i++){
    const t=i/h,p=round(trunk(t)),w=radius(t);
    for(let j=-w;j<=w;j++){
      const u=j/w,scar=(i+2.6*(1-u*u)+u*.8+sin(i*.28)*.68+R()*.63)%7.5;
      const band=scar<1.15?-2:scar<2.1?1:scar>6?-1:0;
      const tone=abs(u)>.94?0:round(3.2-1.6*u+.8*cos(u*3))+band+(R()<.13?-1:0);
      box(c,bands[clamp(tone,0,6)],p+j,-i,1,1);
    }
    if(i%7===1){
      const edge=p+(R()<.5?1:-1)*(w-1);
      box(c,bands[1],edge,-i,2,2);box(c,bands[4],edge,-i,1,1);
    }
    if(R()<.46){
      const xx=p-w+2+floor(R()*(w+1));
      box(c,bands[R()>.6?5:2],xx,-i,1,2+round(R()*2));
    }
  }
  for(let n=0;n<9;n++){
    const x=(R()-.5)*27,y=R()*5;
    line(c,bands[1],x,y,x*.31,-8,2);line(c,bands[3],x,y-1,x*.31,-8);
    box(c,bands[5],x*.66-1,-3,1,2);
  }
  for(let n=0;n<8;n++){
    const x=trunk(1)+(R()-.5)*23;
    line(c,bands[1],trunk(1),-h,x,-h+R()*15,2);
  }
}
function frond(c:Ctx,k:number){
  const R=rng(k*33+102),L=42+R()*14,H=-11-R()*13,Y=k*7-13;
  for(let i=0;i<L;i++){
    const t=i/L,y=H*4*t*(1-t)+Y*t;
    const band=(k===3?0:k===2?1:2);
    const shade=band+(t>.44?1:0);
    const h=round((.25+sin(PI*t)**.68)*10*(.7+R()*.38));
    const gap=i>6&&i<L-2&&R()<.21;
    if(!gap){
      for(let j=0;j<h;j++){
        const d=j/h;
        const x=i-j*(.3+t*.22);
        box(c,greens[d>.87?shade:d>.32?shade+1:shade+2],x,y+j,2,2);
        if(i%5===1)box(c,greens[shade],x,y+j+2,1);
      }
    }
    const crown=round((.6+R()*.4)*sin(PI*t)*6);
    box(c,greens[shade+2],i,y-crown,2,crown+2);
    box(c,greens[shade+3],i,y-crown,2,1);
    if(i%4!==0)box(c,greens[shade+1],i,y,1);
  }
}
function stone(c:Ctx,n:number,winter:boolean){
  const R=rng(n+8);
  const colors=winter?['#485470','#657994','#939eb4','#aec3d3','#e9f8ff','#ffffff']:['#664d52','#886b60','#aa8770','#c8a07b','#e2c29a','#ffe8b5'];
  const height=11+n*2;
  for(let j=0;j<height+3;j++){
    const y=2-j,t=j/height;
    const width=round(15-abs(t-.22)*7-max(0,t-.65)*16+R()*1.7);
    const x=round(-width-t*3);
    box(c,colors[0],x,y,width*2);
    box(c,colors[1],x+1,y,width*1.7);
    box(c,colors[2],x+1,y,width*.86+2);
    box(c,colors[3],x+1,y,width*.45);
    if(t>.69||winter&&t>.5){
      box(c,winter?'#ccdfeb':colors[4],x-1,y,width*2+1);
      if(t>.79||winter&&t>.63)box(c,colors[5],x,y,width*1.55);
    }
    if(R()>.6)box(c,t>.68?colors[4]:colors[2],x+width*1.32,y,2,1);
  }
  box(c,colors[0],-9,3,20,1);
  line(c,colors[1],-6,-6,-2,-3);
}
function parasol(c:Ctx,k:number){
  const [sh,mid,hi]=fabrics[k%3];
  box(c,'#884933',-2,-54,5,55);box(c,'#f3bf85',-2,-54,3,55);box(c,'#fff3cb',-2,-54,1,54);
  for(let j=0;j<2;j++)for(let i=-38;i<=38;i++){
    const t=i/38,h=Math.sqrt(1-t*t),a=Math.asin(t),curve=cos(10*a);
    const y=round(-48+(j?1:-1)*(h*14+curve*1.4));
    const top=round(-67+17*t*t+2*abs(t)),color=floor(a/PI*5+5)%2;
    if(!j){box(c,sh,i,y,1,round(h*26))}
    else{
      const pale=color?'#e7c7a6':sh;
      box(c,pale,i,y-2,1,6);
      box(c,color?'#fff5d5':mid,i,y-1,1,3);
      for(let yy=top;yy<y;yy++){
        const theta=Math.atan2(i,(yy+67)*1.6);
        const stripe=floor(theta*4.8+.5);
        const fold=abs(theta*4.8-stripe);
        const bright=i<0&&fold<.31||yy<top+2;
        box(c,stripe%2===0?(bright?hi:fold>.44?sh:mid):(bright?'#fffef1':fold>.44?'#edc9a8':'#fff3d4'),i,yy);
      }
    }
  }
  oval(c,'#a54537',0,-67,4,2);oval(c,'#ffce87',-1,-69,2,2);box(c,'#fffae5',-2,-70,2);
}
function chair(c:Ctx,k:number){
  const [sh,mid,hi]=fabrics[k%3];
  for(let s of [-12,11]){
    line(c,bark[0],s,-7,s,13,3);line(c,bark[2],s,-7,s,13);
    line(c,bark[1],s,4,s,-11,2);box(c,bark[4],s,9,2,2);
    box(c,bark[0],s,-32,3,39);box(c,bark[3],s,-32,2,37);
    box(c,bark[4],s,-32,1,35);
  }
  box(c,bark[0],-11,-33,24,3);box(c,bark[4],-11,-33,23);
  box(c,sh,-10,-30,21,36);
  for(let i=0;i<21;i++){
    const stripe=floor((i+2)/4)%2;
    box(c,stripe?'#fff4d8':mid,i-10,-30,1,19);
    box(c,stripe?'#fffee9':hi,i-10,-11,1,14);
    box(c,stripe?'#cfaf94':sh,i-10,-13,1,3);
    box(c,stripe?'#fff4d8':mid,i-10,3,1,2);
  }
  box(c,bark[2],-12,5,26,2);box(c,bark[4],-11,5,24);
  for(const s of [-13,11]){
    box(c,bark[0],s,-14,4,13);box(c,bark[3],s,-15,4,13);box(c,bark[4],s,-15,2,12);
    box(c,bark[1],s+1,-4,2,1);
  }
  box(c,sh,-9,-28,20,7);box(c,'#ffd7af',-9,-30,19,7);
  box(c,'#fffeec',-9,-30,18,5);box(c,'#eee0c2',-8,-30,1,6);box(c,'#eee0c2',7,-30,1,6);
}
function small(c:Ctx,kind:PropKind,k:number){
  if(kind==='towel'){
    const [sh,mid,hi]=fabrics[k%3];
    box(c,'#986f4366',-10,-14,22,32);box(c,mid,-11,-15,22,32);
    for(const j of [-13,-10,11,14])box(c,'#fffbe0',-11,j,22,j%2?1:2);
    for(let i=-11;i<11;i+=2){box(c,hi,i,-17,1,2);box(c,sh,i,17,1,2)}
    oval(c,'#bf7344',1,-5,9,4);oval(c,'#eaa550',0,-6,9,4);oval(c,'#ffe093',0,-7,8,4);
    oval(c,sh,0,-8,5,3);oval(c,'#f3b456',0,-11,5,3);oval(c,'#fff0af',-1,-12,4,2);
  }
  if(kind==='board'){
    for(let j=0;j<61;j++){
      const n=round(Math.sqrt(1-((j-30)/30)**2)*7);
      box(c,'#974d46',-n,-j,n*2+1);box(c,'#ffac34',-n+1,-j,n*2-1);
      if(n>1)box(c,'#fff0bd',-1,-j,2);
      if(j>24&&j<35)box(c,'#fc6446',-n+1,-j,n*2-1);
    }
  }
  if(kind==='cooler'){
    box(c,'#19526a',-8,-10,17,12);box(c,'#2ba5b7',-8,-10,15,10);box(c,'#68e0db',-8,-10,3,10);
    box(c,'#d7cbba',-9,-12,19,5);box(c,'#fffbe0',-9,-13,19,4);
    box(c,'#a94b2b',-5,-19,5,6);box(c,'#ff7839',-5,-18,4,5);box(c,'#fff8cd',-5,-19,5);box(c,'#c14b37',-3,-22,1,3);
  }
  if(kind==='crate'){
    box(c,'#37313c',-14,-23,29,25);
    for(let i=0;i<5;i++){
      const x=-12+i*5;
      box(c,bark[1],x,-21,5,21);box(c,bark[2],x,-20,4,19);
      box(c,bark[3],x,-19,1,13);
    }
    line(c,bark[0],-12,-3,9,-21,4);line(c,bark[3],-12,-4,9,-22,3);
    for(const y of [-22,-4]){
      box(c,bark[0],-13,y,27,5);box(c,bark[3],-13,y,26,3);
      for(const x of [-11,10])box(c,'#4c454b',x,y,2,2);
    }
    oval(c,'#aac1db',0,-23,15,4);oval(c,'#e9f4f9',-1,-24,14,4);
    box(c,'#fff',-10,-26,14,2);box(c,'#c7e4f6',-9,-22,4,5);
  }
  if(kind==='fence'){
    for(const y of [-8,-16]){
      box(c,bark[0],-18,y,37,5);box(c,bark[2],-18,y,37,3);
      box(c,'#b3cde6',-18,y-2,37,3);box(c,'#f2fcff',-17,y-3,33,2);
    }
    for(const x of [-13,12]){
      box(c,bark[0],x-3,-22,7,24);box(c,bark[2],x-2,-21,4,21);
      box(c,bark[3],x-2,-19,1,19);oval(c,'#a4bddf',x,-22,5,3);
      oval(c,'#fff',x-1,-23,4,2);
      for(const y of [-15,-7])box(c,'#443440',x,y,2,2);
    }
  }
  if(kind==='lamp'){
    box(c,bark[0],-3,-47,6,48);box(c,bark[2],-3,-46,3,47);
    box(c,'#394457',-8,-53,16,18);box(c,'#ffac4f',-6,-51,12,13);
    box(c,'#fff49a',-5,-51,9,12);box(c,'#fffcee',-4,-48,5,8);
    box(c,'#824536',1,-51,1,13);box(c,'#25314b',-10,-55,20,3);
    for(let j=0;j<7;j++)box(c,'#dceeff',j-10,-55-j,20-j*2,1);
    box(c,'#fff',-6,-61,10,3);box(c,'#e2eefc',-5,-2,10,4);
  }
  if(kind==='stump'){
    box(c,bark[0],-10,-15,21,18);
    for(let i=-9;i<10;i+=3)box(c,bark[i%2?1:2],i,-15,2,16);
    oval(c,'#a0b7d2',0,-13,12,6);oval(c,'#f7ffff',-1,-16,11,5);
  }
}
export function art(a:Atlas,winter:boolean){
  const kinds:PropKind[]=winter?['stone','lamp','stump','crate','fence']:['stone','green','palm','parasol','towel','cooler','board'];
  if(!winter)for(let i=4;i<12;i++)a.add('green'+i,66,54,33,42,c=>bush(c,i));
  for(let k=0;k<4;k++){
    for(const kind of kinds){
      a.add(kind+k,kind==='parasol'?84:78,112,39,89,c=>{
        if(kind==='green')bush(c,k);
        else if(kind==='palm')palm(c,k);
        else if(kind==='stone')stone(c,k,winter);
        else if(kind==='parasol')parasol(c,k);
        else small(c,kind,k);
      });
    }
    a.add('chair'+k,36,55,18,38,c=>chair(c,k));
    a.add('leaf'+k,64,70,2,40,c=>frond(c,k));
  }
  a.add('coconut',24,22,12,11,c=>{
    for(const x of [-5,3,0]){
      const y=x?0:5;oval(c,bark[0],x,y,5,5);oval(c,bark[1],x-1,y-1,4,4);oval(c,bark[3],x-2,y-3,2,1);
    }
  });
  a.add('ball',21,21,10,10,c=>{
    const col=['#f35442','#fffdd9','#20bed7','#fffdd9','#ffb820','#fffdd9'];
    for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
      if(i*i+j*j>70)continue;
      box(c,col[floor((Math.atan2(j+3,i-2)+PI)*3/PI)%6],i,j);
      if(i*i+j*j>46&&i+j>0)box(c,'#84254b50',i,j);
    }
    oval(c,'#fff',2,-3,2,2);box(c,'#fff',-4,-5,3,2);
  });
}
