import {dot,disk,stroke,poly,halo,type C} from './pixels';
import {sin,cos,ease,hash,noise,round,rng,clamp} from '../lab/math';
import {heavens,mountains,plate,gradient,flurry} from './sky';
import {skebob} from './skebob';
import {thursday} from './thursday';
import {grip,rowingScale,type Player} from './passage-actor';

const cream='#fff0b9',ink='#162036',wood='#814844',red='#db412b';
function gulls(g:C,t:number,Y:number){
 const W=g.canvas.width;
 for(let i=0;i<6;i++){
   const x=W*.3+i*17-t*13,y=Y*.45+sin(i*3.7)*14+sin(i+t)*3;
   for(const s of [-1,1]){
     const v=y+sin(t*5+i)*3-1;
     stroke(g,ink,x,y,x+s*4,v);stroke(g,ink,x+s*4,v,x+s*7,v+1);
   }
   dot(g,cream,x-2,y-1,4);
 }
}
function ocean(g:C,t:number,Y:number,X:number,i:number){
 const {width:W,height:H}=g.canvas;
 const dark=i===3;
 g.drawImage(plate('sea',W,H,b=>gradient(b,Y,H,dark?['#84536b','#374568','#203754','#0f203a']:i===2?
 ['#ffbf7c','#a9707c','#4b5878','#253853']:['#ffcca0','#3babb5','#1092a5','#155478'])),0,0);
 // The reflected sky breaks into longer facets nearer the viewer.
 for(let j=0;j<(H-Y)*W/23;j++){
   const p=hash(j,j>>8),y=Y+p*p*(H-Y),x=hash(j>>8,j)*W;
   const u=x+sin(x*.09+t*2+j)*p*6;
   const glint=Math.abs(u-X)<(7+hash(j,7)*64)*p+4+7*sin(t*1.6+j);
   const b=sin(j*13+t*2.5);
   dot(g,glint?(b>.3?cream:'#ffbc766e'):b>.83?'#ffe4c151':b<0?'#04173650':'#81b7c52e',u,y,1+(b+1)*p*8,1+(p>.8?1:0));
 }
}
function launch(g:C,t:number,x:number,y:number,s:number,night:boolean){
 const roll=night?.071:.012;
 g.save();g.translate(round(x),round(y));g.rotate(roll*sin(t*2.2));g.scale(s,s);
 thursday(g,t,night);
 skebob(g,-61,-32,t,night?'speak':'perch',-1,.55);
 for(let j=0;j<29;j++){
   const a=(hash(j,42)+t*.4)%1;
   g.globalAlpha=.29*(1-a);
   disk(g,night?'#151932':'#72637a',31+a*60,-68-a*41+sin(j+3*t)*3,3+a*11,3+a*6);
 }
 g.restore();
 for(let j=0;j<120;j++){
   const u=hash(j,54)*158-79,v=hash(14,j)*26;
   dot(g,j%3?'#12233e54':'#ffac546b',x+s*u+4*cos(v+t*2),y+s*(6+v),2+hash(j,2)*11,1);
 }
 for(let i=0;i<65;i++){
   const q=(hash(i,2)+t*.48)%1;
   dot(g,i%3?'#ccf6efc0':cream,x+s*(q*170-83),y+sin(i+t)*2+5*s,1+q*5);
 }
}
function medicine(g:C,x:number,y:number,s:number){
 g.save();g.translate(round(x),round(y));g.scale(s,s);
 dot(g,ink,-16,-13,33,27);dot(g,wood,-15,-12,30,24);
 for(let i=0;i<5;i++){dot(g,'#d2874e',-14+i*6,-11,5,22);dot(g,'#ffc574',-14+i*6,-11,1,20)}
 for(const v of [-12,9]){dot(g,'#8e4841',-15,v,31,4);dot(g,'#ffac61',-15,v,31)}
 dot(g,cream,-8,-8,17,16);dot(g,red,-2,-6,5,12);dot(g,red,-6,-2,13,5);
 g.restore();
}
function harbour(g:C,t:number,f:C,player:Player){
 const {width:W,height:H}=g.canvas,Y=round(H*.44),q=ease(.3,5.5,t);
 heavens(g,2,t,Y,W*.66);ocean(g,t,Y,W*.66,2);
 g.drawImage(plate('dock',W+38,H,b=>{
   mountains(b,Y-6,'#745071','#b86972','#ffcb99',81);
   for(let x=0;x<W+45;x+=15){
     const h=12+hash(x,4)*22;
     dot(b,'#483750',x,Y-h,16,h+2);dot(b,'#ac625b',x,Y-h-1,15,2);
     for(let j=0;j<3;j++)dot(b,j%2?'#ffcd77':'#a47873',x+j*5,Y-h+5,3,7);
     for(let j=0;j<7;j++)dot(b,'#371d5050',x+sin(j)*3,Y+3+j*2,11);
   }
   for(let x=20;x<W+55;x+=99){
     const y=Y-46-hash(x,12)*34;
     for(const side of [-1,1])stroke(b,ink,x+side*9,Y,x,y,3);
     stroke(b,ink,x-17,y+13,x+44,y-23,4);
     stroke(b,ink,x,y-14,x+44,y-23);stroke(b,ink,x,y-14,x-17,y+13);
     stroke(b,ink,x+44,y-23,x+44,y+7);
     dot(b,'#894547',x+33,y+7,20,11);dot(b,ink,x-10,y+5,18,14);dot(b,cream,x-8,y+7,7,5);
   }
 }),-round(q*22),0);
 gulls(g,t,Y);
 const s=Math.min(1.59,W/261),x=W*(.82-.23*q),y=round(H*.64+sin(2*t)*1.5);
 launch(g,t,x,y,s,false);
 const bx=x-41*s,by=y-22*s,ax=bx-101*s,ay=H*.72;
 dot(g,ink,0,ay,ax+10,H);dot(g,'#b57659',0,ay,ax+7,5);
 for(let j=0;j<6;j++)dot(g,'#654054',ax-12-j*29,ay+5,10,H);
 medicine(g,ax-64,ay-12,1);
 for(let j=0;j<32;j++){
   const k=j/31;
   dot(g,'#46283a',ax+(bx-ax)*k,ay+(by-ay)*k,6,6);
   dot(g,j%2?'#ffcd7d':'#ce7942',ax+(bx-ax)*k,ay+(by-ay)*k,5,2);
 }
 const n=ease(.4,5.5,t),px=ax+(bx-ax)*n,py=ay+(by-ay)*n;
 player(t<.4||t>5.5?'wait':'walk',px,py,.57*s,t,117*n);
 for(let j=0;j<=4;j++)stroke(f,ink,ax+(bx-ax)*j/4,ay+(by-ay)*j/4,ax+(bx-ax)*j/4,ay+(by-ay)*j/4-14,2);
 stroke(f,'#fff4c2',ax,ay-14,bx,by-14,2);
 flurry(f,t,-15);
}

function squall(g:C,t:number,Y:number,strength:number){
 const {width:W,height:H}=g.canvas;
 for(let j=0;j<13;j++){
   const p=(j+1)/13,phase=t*(1.4+p)+j*13;
   for(let x=0;x<W;x+=3){
     const a=sin(x*.034+phase)+.42*sin(x*.097-phase*.72)+noise(x/14,j+t)*.74;
     const h=(H-Y)*p*p;
     const v=Y+h+a*(1+strength*p*11);
     dot(g,j%2?'#17344e':'#254a62',x,v,3,8+h*.19);
     dot(g,'#498498',x,v,3,1+p*2);
     if(a<-.4){
       dot(g,'#add5db',x,v-1,3,2+p*2);
       if(a<-.8)dot(g,cream,x-1,v-1-hash(j,x)*3,4,2);
     }
   }
 }
}
function rain(g:C,t:number){
 const {width:W,height:H}=g.canvas;
 for(let j=0;j<W*H/348;j++){
   const y=(hash(j,23)*H+t*(160+hash(j,34)*114))%H;
   const x=(W*4+hash(j,42)*W-y*.48-t*27)%W;
   stroke(g,j%4?'#def6fa52':'#b9e2ff99',x,y,x-3,y+6);
 }
}
function crossing(g:C,t:number,f:C){
 const {width:W,height:H}=g.canvas,Y=round(H*.43);
 heavens(g,3,t,Y,W*.26);ocean(g,t,Y,W*.26,3);
 squall(g,t,Y,1);
 const q=ease(0,7,t),x=W*(.72-.35*q),y=H*.59+8*sin(t*2.2)+3*cos(t*3.3);
 const s=Math.min(1.48,W/219)*(.76+.24*q);
 const bolt=t-3.23;
 if(bolt>=0&&bolt<.39){
   for(let i=0;i<38;i++){
     const x=W*.28+sin(i*.46)*5+hash(i,8)*7;
     stroke(g,'#fffbea',x,Y*i/38,W*.28+sin((i+1)*.46)*5+hash(i+1,8)*7,Y*(i+1)/38,2);
   }
   if(bolt<.14||bolt>.21&&bolt<.29)dot(g,'#bbc7ff72',0,0,W,H);
 }
 const lx=W*.86-q*29;
 poly(g,ink,[lx-50,Y+9],[lx-8,Y-16],[lx+14,Y-14],[lx+48,Y+9]);
 for(let j=0;j<5;j++)dot(g,j%2?'#973e45':'#baaa9d',lx-8+j,Y-22-j*7,16-2*j,8);
 dot(g,ink,lx-7,Y-60,14,9);
 poly(g,ink,[lx-9,Y-60],[lx,Y-67],[lx+9,Y-60]);
 launch(g,t,x,y,s,true);
 for(let i=0;i<253;i++){
   const q=(hash(i,2)+t*.85)%1;
   const u=x+s*(i%3?-78+q*45:54+q*130);
   dot(f,i%3?'#e4faff':'#75c6d6',u,y+sin(i)*3-4*q*(1-q)*hash(i,1)*19,2+q*3,2);
 }
 for(let x=0;x<W;x+=2){
   const v=H*.76+12*sin(x*.029+t*2)+7*sin(x*.065+t*3.26)+4*noise(x/4,t);
   dot(f,'#0e243e',x,v,2,H);dot(f,'#255470',x,v,2,7+hash(x,3)*9);
   dot(f,'#8dcad8',x,v-1,2,2+noise(x/6,t*3)*6);
 }
 rain(f,t);
}

function palm(g:C,x:number,y:number,s:number,side:number,t:number){
 g.save();g.translate(round(x),round(y));g.scale(s*side,s);
 for(let j=0;j<147;j++){
   const a=round(38*sin(j*.011)),w=round(13-j*.048);
   dot(g,ink,a-w,-j,w+6,2);dot(g,j%6===0?'#885037':'#562f32',a-w+4,-j,w,2);
   dot(g,j%6===0?'#ffc564':'#b16a40',a+1,-j,3);
 }
 g.translate(38,-144);g.scale(Math.min(1,g.canvas.width/(s*335)),Math.min(1,g.canvas.width/(s*275)));
 for(let j=0;j<12;j++){
   const k=j%2?-1:1,r=44+hash(j,55)*56,h=54*hash(10,j),drop=hash(j,88)*67;
   for(let i=0;i<r;i+=2){
     const a=i/r,b=sin(a*Math.PI),x=i*k,y=-b*h+a*(drop-17)+a*4*sin(t*2+j);
     const l=(3+14*b)*(hash(i,j)*.5+.72);
     stroke(g,'#092939',x,y,x-4*k,y+l,3);
     stroke(g,j%3?'#104334':'#176047',x,y,x+7*k,y+l*.71,3);
     stroke(g,j%3?'#438245':'#94ae45',x,y,x+4*k,y+l*.39);
     if(i%4===0)dot(g,'#c8cf6a',x,y,2);
   }
 }
 for(let j=0;j<4;j++)disk(g,'#462637',j*6-9,4+sin(j*7)*5,6,8);
 g.restore();
}
export function dawn(g:C,t:number,front:C,player:Player,title=false){
 const {width:W,height:H}=g.canvas,portrait=W<=H,Y=round(H*(title&&portrait?.43:.405)),sun=W*(title&&!portrait?.7:.49),q=ease(0,7,t);
 heavens(g,4,t,Y,sun);ocean(g,t,Y,sun,4);
 for(let x=0;x<W;x++){
   const h=clamp((Math.abs(x-sun)/W-.18)*4)*noise(x/40,216)*47;
   if(h>1){
     dot(g,'#4c7581',x,Y-h,1,h);
     dot(g,'#306571',x,Y-h*.6-hash(x,77)*5,1,h*.6+6);
   }
 }
 halo(g,sun,Y-29,79,'#ffda8077');gulls(g,t,Y);
 launch(g,t,W*(title?.85:.66),Y+5,.29,false);
 const y=H*.72;
 for(let x=0;x<W;x++){
   const v=y+sin(x*.02)*6+sin(t*1.8+x*.025)*5+noise(x/8,t)*3;
   dot(g,'#c4ebddaa',x,v-12,1,14);
   dot(g,'#ffedb6',x,v,1,H);
   dot(g,'#e6ae79',x,v,1,10+hash(x,77)*4);
   dot(g,'#fffbdc',x,v-4,1,6+hash(x,round(t*3))*5);
   for(let j=0;j<4;j++)dot(g,'#9c614246',x,v+14+hash(x,j)*36,2);
 }
 const x=round(W*(title?(portrait?.5:.7):.57-q*.13)),v=round((title?H*(portrait?.61:.66):Y+15+(H*.205-10)*q)+sin(t*3)*1.5);
 const zoom=title?Math.min(W/159,H/211):.46+q*.66;
 g.save();g.translate(x,v);g.scale(zoom,zoom);
 disk(g,'#12557277',0,5,53,8);disk(g,ink,0,-4,49,10);disk(g,wood,0,-5,45,7);
 g.restore();
 player('row',x,v-4*zoom,zoom*rowingScale,t);
 g=front;
 g.save();g.translate(x,v);g.scale(zoom,zoom);
 poly(g,ink,[-52,-13],[50,-10],[35,5],[-32,6]);
 poly(g,'#b84628',[-46,-9],[46,-8],[34,3],[-31,4]);dot(g,cream,-43,-10,88,3);
 for(const side of [-1,1]){
   const reach=side*(44+cos(t*4)*16),dy=2+8*sin(t*4);
   const wrist=grip(t),ux=side*wrist.x*rowingScale/2,uy=-4+wrist.y*rowingScale/2;
   stroke(g,ink,ux-1,uy-1,reach,dy,4);stroke(g,'#edb766',ux,uy,reach,dy,2);
   stroke(g,wood,reach,dy,reach+side*10,dy+5,4);
   if(dy>0)for(let j=0;j<10;j++)dot(g,cream,reach+side*j*2,dy+sin(j+t*9)*3,3);
 }
 g.restore();
 const scale=H/300,vertical=clamp((H/W-.8)*1.6);
 palm(g,-16-q*29-vertical*13,H*(.76-.085*vertical),scale,1,t);
 palm(g,W+18+q*24+vertical*25,H*(.81-.166*vertical),scale*.90,-1,t+1);
 for(let j=0;j<22;j++){
   const side=j%2?-1:1,a=side<0?W:0;
   const dx=side*hash(4,j)*Math.min(157,W*.45);
   const dy=-H*(.09+.19*hash(j,1));
   for(let k=0;k<55;k++){
     const b=k/55,w=sin(b*Math.PI)*14;
     const u=a+dx*b,v=H+dy*b-b*(1-b)*65+3*sin(j+t+b*2);
     stroke(g,j%3?'#092b37':'#104541',u,v,u-w*side,v+w*1.75,3);
     stroke(g,j%3?'#105145':'#178151',u,v,u+w*side,v+w,2);
     dot(g,'#689544',u,v,2);
   }
 }
}
function landing(g:C,t:number,f:C,player:Player){
 const {width:W,height:H}=g.canvas,Y=round(H*.37),q=ease(0,5.15,t),walk=ease(5.15,7.6,t);
 heavens(g,3,t,Y,W*.64);
 gradient(g,Y,H,['#638499','#28587b','#1d3952']);
 squall(g,t,Y,.76);launch(g,t,W*.7,Y+12+sin(2*t)*2,.36,true);
 const beach=H*.651;
 for(let x=0;x<W;x+=2){
   const v=beach+6*sin(x*.034+t*2.6)+4*noise(x/12,t*1.7);
   dot(g,'#91bac6',x,v-9,2,15);
   dot(g,'#bba899',x,v,2,H);
   dot(g,'#e3cfb2',x,beach+15+sin(x*.033)*4,2,H);
   dot(g,'#effefb',x,v-4,2,4+hash(x,round(t*4))*6);
   for(let j=0;j<6;j++)dot(g,'#644b5261',x,v+11+hash(x,j)*57,2);
 }
 const x=round(W*(.27+.16*q)),z=.38+.82*q;
 const y=round(Y+26+(beach-Y-22)*q+(1-q)*sin(3*t)*6);
 g.save();g.translate(x,y);g.scale(z,z);
 disk(g,'#141a346b',0,6,58,8);disk(g,ink,0,-6,51,11);disk(g,wood,0,-6,46,8);
 dot(g,'#d58a48',-39,-8,78,4);g.restore();
 const afloat=t<5.15;
 const px=x+walk*W*.27,py=y-4*z+walk*19-sin(walk*3.14)*14;
 player(afloat?'row':'walk',px,py,z*(rowingScale+.09*walk),t,walk*112);
 const boat=walk>.48?g:f;
 boat.save();boat.translate(x,y);boat.scale(z,z);
 poly(boat,ink,[-53,-13],[52,-12],[35,6],[-34,8]);
 poly(boat,'#b84628',[-47,-10],[47,-9],[34,3],[-32,5]);
 dot(boat,cream,-48,-11,94,3);dot(boat,'#df783b',-38,-5,75,3);
 for(const side of [-1,1]){
   const h=grip(t),ux=side*h.x*rowingScale/2,uy=-4+h.y*rowingScale/2;
   const rest=ease(4.7,5.15,t);
   const v=2+8*sin(t*4),u=side*(44+cos(t*4)*16);
   const X=ux*(1-rest),A=uy*(1-rest)-11*rest,B=v*(1-rest)-9*rest;
   stroke(boat,ink,X-1,A-1,u,B,4);stroke(boat,'#eeba69',X,A,u,B,2);
   stroke(boat,wood,u,B,u+side*10,B+3,4);
   if(v>0&&t<4.7)for(let j=0;j<12;j++)dot(boat,cream,u+side*j*2,v+sin(j+t*9)*3,3);
 }
 boat.restore();
 for(const side of [-1,1]){
   const u=side===1?-20:W+19;
   palm(f,u,H*.78,Math.min(1.4,W/405),side,t*2);
 }
 dot(f,'#1b2e5470',0,0,W,H);rain(f,t);
}
export function drawPassageSea(g:C,i:number,t:number,front:C,player:Player){
 if(i===2)harbour(g,t,front,player);else if(i===3)crossing(g,t,front);else landing(g,t,front,player);
}
