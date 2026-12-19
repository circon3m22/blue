import {dot,disk,stroke,poly,halo,type C} from './pixels';
import {sin,cos,ease,hash,noise,round,rng,clamp} from '../lab/math';
import {heavens,mountains,plate,gradient,flurry} from './sky';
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
function harbour(g:C,t:number){
 const {width:W,height:H}=g.canvas,Y=round(H*.46),a=ease(0,6,t),sun=.67*W;
 heavens(g,2,t,Y,sun);ocean(g,t,Y,sun,2);
 g.drawImage(plate('harbour',W+30,H,b=>{
   mountains(b,Y-4,'#875575','#bc717a','#ffcb99',81);
   const R=rng(482);
   for(let x=0;x<W+32;x+=13){
     const h=round(R()*18)+8;
     dot(b,'#523c59',x,Y-h,15,h+3);dot(b,cream,x,Y-h,15,2);
     for(let i=0;i<3;i++)dot(b,R()>.4?'#ffad58':'#253450',x+i*4+2,Y-h+4,2,4);
     for(let j=0;j<8;j++)dot(b,'#382d5040',x+sin(j)*3,Y+3+j*2,11);
   }
   for(let x=16;x<W+24;x+=85){
     const z=Y-38-R()*33;
     for(const s of [-1,1])stroke(b,'#433653',x+s*9,Y,x,z,3);
     stroke(b,ink,x-9,z+14,x+36,z-15,3);
     stroke(b,ink,x,z-10,x+36,z-15);stroke(b,ink,x,z-10,x-9,z+14);
     stroke(b,ink,x+36,z-15,x+36,z+16);dot(b,wood,x+29,z+16,16,8);
     dot(b,ink,x-7,z+5,16,10);dot(b,'#ffcf6e',x+1,z+6,6,4);
   }
 }),-round(a*19),0);
 gulls(g,t,Y);
 const X=W*.5+10-a*23,y=Y+round(55+sin(t*2)*1.8),size=Math.min(1.45,W/225);
 launch(g,t,X,y,size,false);
 // Winch over the stern, with a damped pendulum after the trolley stops.
 const q=ease(.2,3.9,t),u=X+size*(58+52*(1-q))+sin(t*4)*4*(1-a);
 const v=y-size*(88-48*ease(2.6,5.5,t)+cos(t)*2);
 for(const s of [-1,1]){
   stroke(g,ink,u+s*3,0,u,v-23);
   stroke(g,ink,u,v-23,u+s*14,v-11,2);
 }
 disk(g,ink,u,v-24,4);dot(g,'#ebb059',u-1,v-25,3,3);medicine(g,u,v,1);
 const edge=round(H*.78);
 dot(g,ink,0,edge,W,H);dot(g,'#f5c2a1',0,edge,W,3);
 for(let x=-80;x<W+100;x+=21){
   const z=x-round(a*43);
   poly(g,'#573549',[z,edge+4],[z+20,edge+4],[z+44,H],[z+26,H]);
   for(let j=0;j<7;j++)dot(g,'#ac746160',z+hash(x,j)*18,edge+6+j*6,9,2);
 }
 for(const base of [-13,9,32])medicine(g,base+12-a*38,edge-6,1.5);
 for(let j=0;j<2;j++){
   const x=W-12-j*18+42*(1-a);
   stroke(g,ink,x,0,x-5,edge,7);stroke(g,'#b25b46',x,0,x-5,edge,2);
 }
 flurry(g,t,5);
}
function reef(g:C,t:number){
 const {width:W,height:H}=g.canvas,Y=round(H*.47),lx=round(W*.79-7*t/6),ly=Y-58;
 heavens(g,3,t,Y,W*.32);ocean(g,t,Y,W*.32,3);
 g.drawImage(plate('islands',W+32,H,b=>{
   for(let i=0;i<W+32;i++){
     const d=Math.max(0,i/W-.4),h=d*(9+noise(i/62,4)*52)+noise(i/11,14)*5;
     dot(b,'#232341',i,Y-h,1,h+3);
   }
 }),-round(t*2),0);
 const lit=t<2.05||t>2.25&&t<2.45;
 poly(g,ink,[lx-14,Y-6],[lx-6,ly+4],[lx+6,ly+4],[lx+14,Y-6]);
 poly(g,'#a4838c',[lx-11,Y-6],[lx-5,ly+5],[lx+3,ly+5],[lx+6,Y-6]);
 for(let j=0;j<2;j++)dot(g,'#8e3742',lx-7-j*2,ly+13+j*19,13+j*4,8);
 dot(g,ink,lx-11,ly+4,23,4);dot(g,ink,lx-8,ly-7,17,12);
 poly(g,ink,[lx-12,ly-6],[lx,ly-16],[lx+12,ly-6]);
 dot(g,lit?cream:'#463659',lx-5,ly-5,10,8);
 if(lit){
   const x=lx-W*.88*cos(t*1.2-.8);
   poly(g,'#ffe18e30',[lx,ly],[x,ly-39+t*21],[x,ly-10+t*23]);halo(g,lx,ly,32,'#ffcb62a8');
 }
 const storm=(j:number)=>{
   const base=Y+8+j*24,amp=3+j*2.6;
   const deep=['#283e61','#223d60','#192e50','#13264a','#0d203a'][j];
   for(let x=0;x<W;x++){
     const p=x*.048+t*2.1+j*2.73;
     const z=sin(p)+.26*sin(x*.12+t*2.7+j)+noise(x/32+t,9+j)-.5;
     const y=base+amp*(z+.18*sin(2*p+1.5)),turn=cos(p);
     const r=noise((x+34*t)*.093,j+12);
     const lip=clamp(.58-z*.35-turn*.4)*amp;
     dot(g,deep,x,y,1,51);
     dot(g,'#215378',x,y,1,lip*1.4+r*4);
     dot(g,'#357499',x,y,1,lip*.74+r*3);
     if(turn<-.3)dot(g,'#5986a8',x,y,1,r*3);
     for(let k=0;k<4;k++){
       const off=hash(x>>2,k+j*4);
       dot(g,k%2?'#4c87ab77':'#09193066',x,y+lip+off*19,2+off*4);
     }
     if(z<-.6){
       const spray=hash(x+round(t*35),j)*(-z);
       dot(g,'#82bacc',x,y-2*spray,1,3+spray*3);
       if(spray>.4)dot(g,'#e1e4dc',x,y-spray*6,2,2);
     }
   }
 };
 for(let j=0;j<3;j++)storm(j);
 const X=W*.48+32*cos(t*.49);
 launch(g,t,X,Y+64+sin(t*2.2)*7,Math.min(1.36,W/252),true);
 for(let j=3;j<=4;j++)storm(j);
 // Whitewater blown off the bow, upwind of the hull.
 for(let i=0;i<96;i++){
   const a=(hash(i,9)+t*.95)%1,b=Math.max(0,-cos(2.2*t))+.2;
   const sx=X-73*Math.min(1.36,W/252)+a*(23-hash(41,i)*53);
   const sy=Y+68+sin(t*2.2)*7-b*4*a*(1-a)*hash(i,42)*28;
   dot(g,i%3?'#92ddf2a1':'#fff7dd',sx,sy,1+(1-a)*3,2);
 }
 const flash=ease(.4,0,Math.abs(t-3.6));
 if(flash){
   g.globalAlpha=flash;let x=W*.12,y=0;
   for(let i=0;i<17;i++){
     const u=x+hash(42,i)*18-7;
     stroke(g,'#c1ddff',x,y,u,y+Y/17);x=u;y+=Y/17;
   }
   dot(g,'#c6e8ff60',0,0,W,H);g.globalAlpha=1;
 }
 for(let i=0;i<W*H/220;i++){
   const u=(hash(i,11)*W-t*155+W*12)%W,v=(hash(41,i)*H+t*265)%H;
   stroke(g,'#d6e5ff48',u,v,u-4,v+7);
 }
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
export function drawPassageSea(g:C,i:number,t:number,front:C,player:Player){
 if(i===2)harbour(g,t);else if(i===3)reef(g,t);else dawn(g,t,front,player);
}
