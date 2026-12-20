import {disk,dot,halo,stroke,poly,type C} from '../island/pixels';
import {abs,clamp,cos,hash,mix,noise,round,sin} from './math';
import {leg,halfWidth,swell,type Lifeboat} from './lifeboat';

let frame:ImageData;
export function seaCamera(W:number,H:number,b:Lifeboat){
 const horizon=round(H*.244),at=H*.707;
 const range=Math.min(W*.54,H*.89),track=b.x*.57;
 const focal=clamp(H*.063,17,28);
 const scale=(z:number)=>focal/Math.max(6,focal+z);
 const px=(u:number,z=0)=>W*.5+(u-track)*range*scale(z);
 const base=(z:number)=>horizon+(at-horizon)*scale(z);
 const height=Math.min(14,H*.032);
 return {horizon,at,range,track,focal,scale,px,base,height};
}

function skyline(c:C,W:number,h:number,t:number,flash:number,pan:number){
 const moon=W*.76-pan*.34;
 const sky=c.createLinearGradient(0,0,0,h);
 sky.addColorStop(0,'#060c22');sky.addColorStop(.63,'#263766');sky.addColorStop(.94,'#7287a4');sky.addColorStop(1,'#e5a487');
 c.fillStyle=sky;c.fillRect(0,0,W,h);
 halo(c,moon,h*.56,68,'#b5e5ffbd');disk(c,'#e3f6ff',moon,h*.56,11);
 // Clouds drift at different speeds over the mountain silhouettes.
 for(let i=0;i<3;i++)for(let x=0;x<W;x+=2){
   const u=x+pan*.25-t*(3+i*1.6);
   const v=round(h*(.16+.135*i+.36*noise(u/76,12*i)+.1*noise(u/18,i+7)))-i*9;
   dot(c,['#41527fab','#2b395ec4','#111a38ea'][2-i],x,0,2,v);
   dot(c,'#a5c7d52b',x,v,2,1);
 }
 for(let i=0;i<54;i++){
   const x=(hash(i,8)*(W+86)+t*(3+i%3))%(W+86)-86;
   dot(c,i%3?'#1a214388':'#777ead77',x,h*(.45+.41*hash(i,7)),7+hash(i,5)*48,1+i%3);
 }
 if(flash){
   const u=W*(.1+hash(Math.floor(t/8.3),7)*.78);
   halo(c,u,22,94,'#e1deffb0');
   let x=u;
   for(let j=0;j<h;j+=6){
     const n=x+hash(j,3)*17-7;stroke(c,'#eefaff',x,j,n,j+6);
     if(j%18===0)stroke(c,'#becaff',x,j,x-13,j+14);x=n;
   }
 }
 for(let layer=0;layer<3;layer++)for(let x=0;x<W;x++){
   const u=x+pan*(.24+.14*layer),a=abs(u/W-.5);
   const v=h*(.042+(.09+noise(u/39,layer*4)*.36+noise(u/9,layer)*.11)*a)*(1-layer*.23);
   dot(c,['#41486a','#252c50','#121c37'][layer],x,h-v,1,v+1);
   if(layer===2&&hash(u,8)>.932&&a>.24)dot(c,'#ffb560',x,h-2,2);
 }
 const lx=W*.17-pan*.4,ly=h-12;
 disk(c,'#101831',lx,h,32,8);
 poly(c,'#101731',[lx-7,h],[lx-4,ly-24],[lx+4,ly-24],[lx+7,h]);
 dot(c,'#b95741',lx-4,ly-10,6,6);dot(c,'#bea6a4',lx-4,ly-16,6,6);
 dot(c,'#111531',lx-6,ly-25,13,3);dot(c,'#ffe9a1',lx-3,ly-22,7,5);
 halo(c,lx,ly-19,25,'#ffab60bb');
 poly(c,'#ffeab82b',[lx,ly-21],[lx+W*cos(t*.62),ly-44],[lx+W*cos(t*.62),ly-9]);
 return moon;
}

export function nightSea(c:C,W:number,H:number,b:Lifeboat,t:number){
 const cam=seaCamera(W,H,b);
 const {horizon,at,range,track,focal,scale,px,base,height}=cam;
 const flash=Math.max(0,1-abs(t%8.3-3.1)*6,.68-abs(t%8.3-3.43)*11);
 const moon=skyline(c,W,horizon,t,flash,track*range*.24);
 const origin=b.distance*leg;
 const surface=(u:number,z:number)=>base(z)-height*scale(z)*swell(u*halfWidth,origin+z,t);
 // Traverse the projected sea from the horizon towards the camera, letting
 // nearer crests overwrite the troughs. Sample noise in metres, not pixels.
 const rows=H-horizon;
 if(!frame||frame.width!==W||frame.height!==rows)frame=c.createImageData(W,rows);
 const data=frame.data,span=at-horizon;
 const prev=new Float32Array(W),last=new Int16Array(W);
 let prevZ=500;
 for(let j=1;j<rows+height*5;j+=j<span*.42?1:2){
   const s=j/span,z=focal*(1/s-1),worldZ=origin+z,dz=Math.max(.025,prevZ-z);
   const mist=clamp(j/(span*.34)),power=height*s*mist;
   for(let i=0;i<W;i++){
     const u=((i-W/2)/(range*s)+track)*halfWidth;
     const h=swell(u,worldZ,t),y=round(j-h*power);
     const slope=clamp((h-prev[i])/dz,-.75,.75);prev[i]=h;
     const grain=hash(Math.floor(u*6),Math.floor((worldZ+3*t)*9));
     const ripple=sin(u*3.1+worldZ*7+t*6+sin(u*5+t))* .06;
     const foam=clamp((h-1.08)*1.9+grain*.59+slope*.67-.19);
     const glint=clamp(1-abs(i-moon+sin(worldZ*2)*6)/(grain*range*.36+4))*clamp(.19+slope*1.8+ripple);
     const l=clamp(.25+slope*.84+h*.16+grain*.086+ripple);
     const v=foam*mist+glint*.57+flash*.28;
     const r=6+14*l+v*176+34*(1-mist),g=15+l*83+v*166+43*(1-mist),blue=35+l*85+v*144+48*(1-mist);
     for(let q=Math.max(0,last[i]);q<=Math.min(rows-1,y);q++){
       const k=(q*W+i)*4;
       data[k]=r;data[k+1]=g;data[k+2]=blue;data[k+3]=255;
     }
     last[i]=y;
   }
   prevZ=z;
 }
 c.putImageData(frame,0,horizon);
 const x=px(b.x),y=at-b.lift*height;
 c.save();c.beginPath();c.rect(0,horizon-12,W,rows+12);c.clip();
 return {...cam,x,y,surface,flash,origin};
}
export function squall(c:C,W:number,H:number,t:number,flash:number){
 c.restore();
 for(let i=0;i<W*H/295;i++){
   const u=(hash(i,i>>8)*(W+30)+t*(88+i%19))%(W+30)-18;
   const v=(hash(i>>8,i)*H+t*(198+i%49))%H;
   stroke(c,i%7?'#a1cafa33':'#def9ff65',u,v,u+2+i%4,v+5+i%7);
 }
 if(flash){c.globalAlpha=flash*.21;dot(c,'#eaf6ff',0,0,W,H);c.globalAlpha=1}
}
