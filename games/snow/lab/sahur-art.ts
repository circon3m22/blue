import {woodBack,woodColors,woodFront} from './sahur-body';
import {dot,disk,stroke,sheet,type C,type Pt} from '../island/pixels';
import {sin,cos,round,abs,ease,clamp,PI,DEPTH} from './math';
import type {Batch} from './batch';
import type {Sahur} from './sahur';

// One cell in the reference sheet is 62 x 62 logical pixels. The origin
// is the middle of the trunk on the ground, with the cut surface at -48.
const palette:Record<string,string>={
 ...woodColors,
 k:'#4b2823',d:'#673727',r:'#81452e',s:'#995534',b:'#ae653b',
 o:'#bf7647',h:'#cf8951',l:'#de9d60',g:'#edb879',p:'#ffda96',
 w:'#fff8eb',a:'#e7d3b6',e:'#382126'
};
function pixels(g:C,x:number,y:number,rows:string[]){
 rows.forEach((row,j)=>{
  for(let i=0;i<row.length;i++){
    const c=palette[row[i]];
    if(c)dot(g,c,x+i,y+j);
  }
 });
}
const {k,d,s,b,o,h,l,g:gold}=palette;
const plates:HTMLCanvasElement[]=[];
function log(view:number){
 if(plates[view])return plates[view];
 const ctx=sheet(21,39);
 pixels(ctx,0,0,view===1||view===2?woodFront:woodBack);
 return plates[view]=ctx.canvas;
}
function eye(c:C,x:number,blink:number,angry:boolean,narrow:boolean){
 c.save();c.translate(x,-66);
 if(narrow)c.scale(.86,1);
 pixels(c,-7,-15,angry?
  ['kk..........','drkk........','shhrkk...dd.','.dbbrrkkkdk.','...ddddkkk..']:
  ['....dddddd..','..ddohhhobd.','.dohllllhbrd','.khhbbbbbbrd','dkddddddddd.','dk..........']);
 if(blink>.62)pixels(c,-6,0,['dd.........d','rkddddddddkk','.rkkkkkkkks.','..rooooobr..']);
 else{
   const eye=[
     '....dddd....','...kkaaakd..','..daawwwwkd.','.dawwwwwwwk.','.kwweeeewwak',
     'dawweeeeewwk','kawweewweewk','kwwweeeweewk','kwwweeeeeewk','kwwweeeeeewk',
     'dawwwwwwwwak','.kawwwwwwak.','..kkkaaakkd.','....ddddd...'
   ];
   if(blink>.16)eye.splice(0,5,'............','............','............','...ddddddd..','.dkkkkkkkkkd');
   pixels(c,-6,-7,eye);
 }
 c.restore();
}
function face(c:C,v:number,blink:number,angry:boolean,shout:boolean){
 if(v>2)return;
 c.save();c.scale(.5,.5);
 const side=v===0,front=v===2;
 if(!side){
   for(const x of [-1,1]){
     c.save();c.scale(x,1);
     pixels(c,11,-60,['..obbbbbrd.','.ochhhhoobd','ochllllhhbd','ohhhhhlhhbk','ohhhhhhoobk','oohhhooobsd','booooobbrsd','..bbbbsrrd.','.....rrd...']);
     c.restore();
   }
 }
 if(front){eye(c,-10,blink,angry,false);eye(c,11,blink,angry,false)}
 else if(side)eye(c,12,blink,angry,false);
 else {eye(c,-2,blink,angry,false);eye(c,16,blink,angry,true)}
 if(side){
  pixels(c,15,-63,['....dddd....','....roobd...','...bohllhd..','..ohhllllhd.','.ohhhhhhobdk','oohhhooobbrk','bbboobbbbsrk','rssssssrrdk.','drdddddkkk..']);
 }else{
  c.save();c.translate(front?0:10,2);
  pixels(c,-7,-64,['...ohhhhhoo...','...ohhhhhoo...','..bohhhhhoob..','..bohhhhhoob..','.dohhhhlhhhbd.','.khhhlhhhhoosk','dkohhhhhooobsk','dkboooooobbbdk','.krbbbbbbbbrk.','..krrsssrrkk..','...dkkkkkkd...','.....rrr......']);
  c.restore();
 }
 if(shout){
   const x=front?0:side?15:7;
   disk(c,k,x,-47,8,6);disk(c,'#301a20',x,-47,6,4);dot(c,'#ffecbb',x-5,-51,10,2);dot(c,'#b75d48',x-4,-45,8,2);
 }else if(side)pixels(c,10,-52,['dk..........','dkk.......dk','.dkkkkkkkkk.','..rsrrrrrd..','...hhlllh...','.....bbb....']);
 else{
  c.save();c.translate(front?0:6,1);if(!front)c.scale(.82,1);
  pixels(c,-14,-52,[
   '.dd.....................dd..','dkkk...................dkkd.','rsdkk.................dkkrr.',
   '...dkkkk...........dkkkk....','.....dkkkkkkkkkkkkkkkd......','.......drrrrrrrrrrrd........',
   '.........booooooob..........','.........ohlllllho..........','..........ohhhhho...........','...........sssss............'
  ]);c.restore();
 }
 c.restore();
}
function limb(c:C,a:Pt,m:Pt,z:Pt,shade:boolean){
 for(const [color,n] of [[k,4],[shade?s:o,2],[shade?b:h,1]] as const){
  const q=n===4?-2:-1;
  stroke(c,color,a[0]+q,a[1]+q,m[0]+q,m[1]+q,n);
  stroke(c,color,m[0]+q,m[1]+q,z[0]+q,z[1]+q,n);
 }
}
function hand(c:C,[x,y]:Pt){
 c.save();c.translate(x,y);c.scale(.5,.5);
 pixels(c,-5,-5,['..kkkkk..','.klhhbbk.','klghhboak','khhhboosk','khhoobssk','kobbbssdk','dsbssrrdk','.krrrddk.','..kkkkk..']);c.restore();
}
function club(c:C,grip:Pt,angle:number){
 // The grip is the pivot. Rotate on the integer lattice, keeping the
 // bright left-hand bevel on the handle and the cap on the broad end.
 const dx=sin(angle),dy=-cos(angle);
 c.save();c.scale(.5,.5);
 // Inverse mapping keeps the outline closed even during a horizontal swing.
 for(let y=-48;y<=48;y++){
   for(let x=-48;x<=48;x++){
     const along=(x*dx+y*dy)*.5,across=(-x*dy+y*dx)*.5;
     if(along< -4.7||along>22.4)continue;
     const width=along< -2.7?2.16:along<5?1.68:along<19?1.68+(along-5)*.11:3.22;
     const edge=width-abs(across)-Math.max(0,along-20)*.77;
     if(edge<0)continue;
     const color=edge<.84||along>21.5||along< -3.84?k:edge<1.24?d:along>20?gold:across< -1?l:across<.4?h:across<1.1?b:s;
     dot(c,color,grip[0]*2+x,grip[1]*2+y);
   }
 }
 c.restore();
}
function shotgun(c:C,grip:Pt,a:number,flash:number){
 const dx=cos(a),dy=sin(a)*DEPTH;
 const x=grip[0],y=grip[1],u=x+23*dx,v=y+23*dy;
 const steel='#211e2c';
 const rail=(color:string,start:number,end:number,height:number,size:number)=>{
   stroke(c,color,x+dx*start-size/2,y+dy*start+height-size/2,
     x+dx*end-size/2,y+dy*end+height-size/2,size);
 };
 rail(steel,-10,0,1,6);rail('#99502e',-10,0,1,4);rail('#eba153',-11,-3,0,1);
 rail(steel,-2,21,0,5);rail('#666373',-2,21,-1,2);
 rail('#d7d4be',0,21,-2,1);rail(steel,20,21,-3,1);
 rail(steel,6,16,2,4);rail('#a04b26',6,16,2,2);
 rail('#f5a652',6,15,1,1);rail('#f95333',1,3,0,2);
 rail(steel,-1,0,4,3);
 if(flash>0){
   const reach=4+flash*9;
   disk(c,'#ff7625',u,v,4);stroke(c,'#ffbf43',u,v,u+dx*reach,v+dy*reach,3);
   stroke(c,'#fffada',u,v,u+dx*reach*.72,v+dy*reach*.72,2);
 }
}
export const sahurScale=.89;
export function pose(e:Sahur){
 const cycle=e.stride,walk=e.walk;
 const oct=(round(e.angle*4/PI)+8)%8,flip=oct===4||oct===3||oct===7?-1:1;
 const view=[0,1,2,1,0,3,4,3][oct];
 const dx=cos(e.angle)*flip,dy=sin(e.angle);
 const side=view===0,back=view>=3;
 const bob=-round(abs(sin(cycle))*walk*2);
 const recoil=e.state==='reload'?ease(1.34,1.52,e.left):0;
 const hurt=e.state==='stun'?ease(0,.29,e.left):0;
 const winding=e.state==='windup'?ease(.62,.19,e.left):e.state==='strike'?ease(.24,.34,e.left):0;
 const smash=e.state==='strike'?ease(.34,.24,e.left)*ease(0,.18,e.left):0;
 const ready=e.state==='aim'||e.state==='reload';
 const load=e.state==='reload'?ease(1.4,1.06,e.left)*ease(.05,.46,e.left):0;
 const raise=ready?1-load:e.shooter?.16:0;
 const weaponSide=side?-1:(back?1:-1)*flip;
 const hands=([0,1] as const).map(i=>{
   const arm=(i?-1:1)*weaponSide,reach=(i?1:-1)*sin(cycle)*walk*6;
   const shoulder:Pt=[side?-3:arm*10,-21+bob];
   let x=(side?1:arm*(i?13:15))+reach*dx,y=(i?-12:-15)+bob+dy*reach*.36;
   let elbow:Pt=[side?-3:arm*12,-16+bob];
   if(side&&!i&&flip<0&&!e.shooter){
     shoulder[0]=10;elbow=[13,-16+bob];
   }
   if(side&&i&&!e.shooter){x=1+reach*.67;y=-11+bob;elbow=[-4+reach*.4,-16+bob]}
   if(!i){
    if(e.shooter){
      x=dx*(9+raise*10-recoil*4)+arm*(1-abs(dx))*(13-raise*4);
      y=-14-raise*12+dy*raise*9+bob;
      elbow=[round((shoulder[0]+x)/2+arm*2),round(y*.5-6)];
    }else{
      x+=dx*((side?(flip<0?15:-1):0)-(flip<0&&side?6:15)*winding+(side&&flip<0?5:18)*smash);
      y+=-16*winding-7*smash+dy*smash*11;
      if(winding||smash)elbow=[round(x*.5+arm*5),round(y*.5-6)];
    }
   }else if(e.shooter&&ready){
     // The other hand supports the barrel, dips to fetch a cartridge
     // and returns to the breech as the firing arm lowers.
     const reach=dx*(29-14*load)-arm*(1-abs(dx))*8;
     const insert=load*ease(1.09,.77,e.left)*ease(.35,.68,e.left);
     x=reach+arm*(1-insert)*load*6;
     y=-23+dy*7+load*15-insert*9+bob;
     elbow=[round((shoulder[0]+x)/2+arm*2),round(y*.5-5)];
   }
   return {hand:[round(x),round(y)] as Pt,elbow,shoulder};
 });
 const tilt=(side&&flip<0?1:weaponSide)*(.28+.09*sin(cycle)*walk);
 const hand=hands[0].hand;
 const sight=ready&&e.aim?Math.atan2(
   ((e.aim.y-e.y)/sahurScale-hand[1])/DEPTH,
   (e.aim.x-e.x)*flip/sahurScale-hand[0]):Math.atan2(dy,dx);
 const weapon=e.shooter?sight+(1-raise)*.77-recoil*.15:
    tilt*(1-smash)-winding*dx*.9+smash*(dx*1.52+dy*weaponSide*2.35);
 const muzzle={x:e.x+flip*(hand[0]+23*cos(weapon))*sahurScale,y:e.y+(hand[1]+23*sin(weapon)*DEPTH)*sahurScale};
 return {hands,view,flip,back,dx,dy,bob,weapon,muzzle,recoil,hurt,side,load};
}
export function drawSahur(c:C,e:Sahur){
 const a=pose(e),{hands,view,dx,dy,bob,weapon,recoil}=a;
 const down=e.state==='down'?ease(.54,.12,e.left):0;
 c.save();c.scale(a.flip,1);c.translate(-round(recoil*2+a.hurt*3),-down*4);
 if(down)c.rotate(down*1.52);
 const leg=(i:number)=>{
   const s=i?1:-1,z=sin(e.stride)*s*e.walk;
   const lift=Math.max(0,cos(e.stride)*s)*e.walk*4;
   const hx=s*(a.side?2:5)+(a.side?1:0);
   const fx=round(hx+dx*z*(a.side?7:4)),fy=round(-2+dy*z*3-lift+(a.side&&!i?-1:0));
   limb(c,[hx,bob-11],[hx+dx*lift*.7+z*dx*2,-7-lift*.6],[fx,fy],!i);
   c.save();c.translate(fx,fy);
   if(!a.side&&i===0)c.scale(-1,1);
   if(view===3&&i)pixels(c,-2,-1,['khhodk..','khooobdk','dkkkkkkd']);
   else if(view===4||view===3)pixels(c,-3,-1,['.koook.','khoobsk','kkkkkkk']);
   else pixels(c,-2,-1,['khhodk..','khooobdk','dkkkkkkd']);
   c.restore();
 };
 const hiddenGrip=a.side&&a.flip<0&&!e.shooter;
 const arm=(i:number)=>{
   const joint=hands[i];
   limb(c,joint.shoulder,joint.elbow,joint.hand,i===1);
   if(!i&&!down){
     if(e.shooter)shotgun(c,joint.hand,weapon,recoil);
     else club(c,joint.hand,weapon);
   }
   if(i&&a.load>.58)dot(c,'#ff473b',joint.hand[0],joint.hand[1]-4,2,4);
   hand(c,joint.hand);
 };
 if(dy*sin(e.stride)>0){leg(0);leg(1)}else{leg(1);leg(0)}
 const reloadHand=e.shooter&&(a.load>.1||e.state==='aim'||e.state==='reload')&&view<3;
 if(hiddenGrip)arm(0);else if(!reloadHand&&(a.side||view===3||view===1&&a.flip<0))arm(1);
 if(view===4)arm(0);
 c.drawImage(log(view),-10.5,-48+bob);
 c.save();c.translate(0,bob);
 const blink=clamp(1-abs(((e.clock+e.id*.87)%3.73)-2.36)/.12);
 face(c,view,down?1:blink,e.state==='aim'||e.state==='windup',e.state==='strike'||e.state==='stun'||recoil>.4);
 c.restore();
 if(!reloadHand&&(hiddenGrip||!a.side&&view!==3&&!(view===1&&a.flip<0)))arm(1);
 if(!hiddenGrip&&view!==4)arm(0);
 if(reloadHand)arm(1);
 c.restore();
}
let buffer:C;
export function sahurSprite(b:Batch,e:Sahur,over:boolean){
 if(!e.hp&&!e.left)return;
 if(!buffer){buffer=sheet(232,168,{willReadFrequently:true});buffer.scale(2,2);buffer.translate(58,70)}
 const slot=b.atlas.add('sahur'+e.id,232,168,116,140,()=>{});
 buffer.clearRect(-58,-70,116,84);
 buffer.save();
 if(e.inside){
   // Step out from the dark doorway, widening the visible silhouette
   // as the arms and weapon clear the door posts.
   const progress=e.emerging,width=13+38*progress*progress;
   buffer.beginPath();buffer.rect(-width,-51,2*width,58);buffer.clip();
   buffer.globalAlpha=Math.min(1,progress*3);
   buffer.scale(.82+.18*progress,.82+.18*progress);
 }
 drawSahur(buffer,e);buffer.restore();
 b.update(slot,buffer.getImageData(0,0,232,168));
 b.draw(slot,e.x,e.y,sahurScale/2,e.hp?1:ease(0,.23,e.left),0,1,over);
}
