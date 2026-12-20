import {disk,dot,halo,stroke,type C} from '../island/pixels';
import {abs,clamp,hash,noise,round,sin} from './math';
import {leg,halfWidth,swell,type Lifeboat} from './lifeboat';

let frame:ImageData;
export function nightSea(c:C,W:number,H:number,b:Lifeboat,t:number){
 const at=H*.685,mid=W/2,range=W*.36,horizon=round(H*.19);
 const flash=Math.max(0,1-abs(t%8.3-3.1)*6, .68-abs(t%8.3-3.43)*11);
 const height=Math.min(11,H*.024),span=H*.97;
 const px=(u:number)=>mid+u*range;
 const py=(d:number,u=b.x)=>at-(d-b.distance)*span-height*swell(u*halfWidth,d*leg,t);
 const sky=c.createLinearGradient(0,0,0,horizon);
 sky.addColorStop(0,'#080e23');sky.addColorStop(.8,'#41446e');sky.addColorStop(1,'#e1a3a0');
 c.fillStyle=sky;c.fillRect(0,0,W,horizon);
 for(let i=0;i<90;i++){
   const x=(hash(i,8)*(W+140)+t*(6+i%4))%(W+140)-70,y=horizon*hash(i,7)*.7;
   disk(c,i%3?'#1a2143bb':'#343663aa',x,y,15+hash(i,5)*48,2+hash(i,6)*10);
 }
 const moon=W*.8;
 halo(c,moon,horizon*.58,48,'#a4d8ff88');disk(c,'#daf6ff',moon,horizon*.58,11);
 for(let i=0;i<22;i++)dot(c,'#37456cc2',(hash(i,17)*(W+70)+t*7)%(W+70)-70,horizon*(.38+.44*hash(i,12)),38+hash(i,11)*31,2);
 if(flash){
   const u=W*(.1+hash(Math.floor(t/8.3),7)*.78);
   halo(c,u,22,94,'#e1deffb0');
   let x=u;
   for(let j=0;j<horizon;j+=6){
     const n=x+hash(j,3)*17-7;stroke(c,'#eefaff',x,j,n,j+6);
     if(j%18===0)stroke(c,'#becaff',x,j,x-13,j+14);x=n;
   }
 }
 for(let x=0;x<W;x++){
   const h=(noise(x/24,4)*24+noise(x/6,2)*6)*abs(x/mid-1);
   dot(c,'#0c142e',x,horizon-h,1,h+1);
 }
 const lx=W*.15;
 dot(c,'#131630',lx-3,horizon-22,7,23);dot(c,'#ffd889',lx-2,horizon-21,5,4);
 halo(c,lx,horizon-19,18,'#ffb660b0');
 // Rasterise the displaced water surface from back to front. Height differences
 // shade its slopes. Forward-facing crests obscure the trough behind them.
 const rows=H-horizon;
 if(!frame||frame.width!==W||frame.height!==rows)frame=c.createImageData(W,rows);
 const data=frame.data;
 for(let i=0;i<W;i+=2){
   const u=(i-mid)/range*halfWidth;
   let prev=0,last=0;
   for(let j=-2;j<rows+32;j+=2){
     const z=b.distance*leg+(at-j-horizon)/span*leg;
     const h=swell(u,z,t),fade=clamp(j/56);
     const y=round(j-h*height*fade),s=(h-prev)*span/(2*leg);
     prev=h;
     const grit=hash(i>>1,Math.floor(z*4)),foam=clamp((h-1.05)*1.6+s*.38+grit*.55-.38);
     const glint=clamp(1-abs(i-moon+sin(z*4)*6)/(grit*27+6))*clamp(.24+s*1.6);
     const l=clamp(.33+s*.7+h*.18+grit*.085);
     const value=foam*fade+glint*.54+flash*.33;
     const r=6+14*l+value*158,g=16+l*70+value*158,blue=43+l*85+value*141;
     for(let v=Math.max(0,last);v<=Math.min(rows-1,y);v++){
       const k=(v*W+i)*4;
       data[k]=r;data[k+1]=g;data[k+2]=blue;data[k+3]=255;
       if(i+1<W){data[k+4]=r;data[k+5]=g;data[k+6]=blue;data[k+7]=255}
     }
     last=y;
   }
 }
 c.putImageData(frame,0,horizon);
 const x=px(b.x),y=at-b.lift*height;
 c.save();c.beginPath();c.rect(0,horizon,W,rows);c.clip();
 return {x,y,px,py,flash,horizon};
}
export function squall(c:C,W:number,H:number,t:number,flash:number){
 c.restore();
 for(let i=0;i<W*H/410;i++){
   const u=(hash(i,i>>8)*(W+30)+t*(88+i%19))%(W+30)-18;
   const v=(hash(i>>8,i)*H+t*(198+i%49))%H;
   stroke(c,i%7?'#a1cafa3b':'#def9ff77',u,v,u+2+i%4,v+5+i%7);
 }
 if(flash){c.globalAlpha=flash*.21;dot(c,'#eaf6ff',0,0,W,H);c.globalAlpha=1}
}
