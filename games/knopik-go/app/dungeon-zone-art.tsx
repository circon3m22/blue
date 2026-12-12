import {memo} from "react";

// One 256 × 144 pixel plate per chapter. Draw into an indexed grid once, then
// batch horizontal runs by ink. No thousands of little React nodes on swipe.
const plates = new Map<number, [string,string][]>();
const colors = [
 "0a1322 102134 193651 235367 318686 64beb1 b4f5ce 39514d 728347 c4bc68 b55731 f39b40 ffe590",
 "180f22 28182b 452135 70333a ac4935 ec6c34 ffbd56 683d40 ad6547 f2a65e ee4829 ff982c ffe999",
 "101327 1b2037 30344a 484b64 69738b 8aa4ac dbddbf 573646 9f4447 f87751 f33936 ff9154 fff3ac",
 "08152b 0e2441 173e65 225e89 338dae 61d4da d7ffea 385b75 51899c 9ec7c0 b15339 f49a44 ffe393",
 "100e2b 21183f 382357 5e357c 9951ac e385e6 ffeaff 264573 318cb9 77e8ee 398cfa 48f4fc efffff",
 "0e1a29 143038 1c4846 2d6460 518976 99b883 f4d582 47323b 935046 d4844d f4763c ffb954 fff4ad",
 "11132b 252241 3c3454 645070 9b6583 e58a81 ffd095 434157 6f6778 aba2a2 ab3544 f16045 ffe698"
].map(row=>row.split(" "));

function drawPlate(zone:number){
 const pixels=new Uint8Array(256*144);
 let seed=zone*7919;
 const rand=(n:number)=>{seed=seed*16807%2147483647;return Math.floor(seed*n/2147483647);};
 function box(x:number,y:number,w:number,h:number,c:number){
   const l=Math.max(0,Math.round(x)),r=Math.min(256,Math.round(x+w));
   if(l>=r)return;
   for(let j=Math.max(0,Math.round(y));j<Math.min(144,Math.round(y+h));j++)pixels.fill(c,j*256+l,j*256+r);
 }
 function disc(x:number,y:number,r:number,c:number,ratio=1){
   for(let j=-Math.floor(r*ratio);j<=r*ratio;j++){
     const d=Math.round(Math.sqrt(Math.max(0,r*r-(j/ratio)**2)));
     box(x-d,y+j,2*d+1,1,c);
   }
 }
 function line(x:number,y:number,u:number,v:number,c:number,s=1){
   const n=Math.max(Math.abs(x-u),Math.abs(y-v),1);
   for(let j=0;j<=n;j++)box(x+(u-x)*j/n,y+(v-y)*j/n,s,s,c);
 }
 function lamp(x:number,y:number){
   box(x-4,y-2,9,12,0);box(x-2,y,5,8,10);box(x-1,y,3,7,11);box(x,y,1,6,12);box(x-3,y+5,7,1,8);
 }
 function masonry(x:number,y:number,w:number,h:number,ink:number){
   box(x,y,w,h,ink);
   for(let j=0;j<h-3;j+=5)for(let i=(j%2)*6;i<w-9;i+=12){
     const shade=ink+rand(2);
     box(x+i,y+j,11,4,shade);if(rand(4)===1)box(x+i,y+j,rand(7)+2,1,shade+1);
   }
 }
 function arch(x:number,y:number,r:number,c:number){
   disc(x,y,r,c);box(x-r,y,r*2+1,112-y,c);
 }
 function pipe(x:number,w:number,h:number,c:number){
   box(x-1,0,w+2,h,0);box(x,0,w,h,c);box(x+2,0,Math.ceil(w/3),h,c+1);box(x+2,0,1,h,c+2);
   for(let j=12;j<h-7;j+=36){
     box(x-2,j,w+4,7,0);box(x-2,j,w+4,4,c);box(x-2,j,w+4,1,c+1);
     box(x,j+2,2,1,c+2);box(x+w-2,j+2,2,1,c+2);
   }
 }
 function pine(x:number,y:number,h:number,c:number){
   box(x-1,y-h,3,h,c);
   for(let j=4;j<h*.91;j++){
     const w=Math.floor(j*.2*(.64+(j%9)/18))+rand(3);
     box(x-w,y-h+j,w*2,1,c);if(j%3===0)box(x-w,y-h+j+1,w/2,1,c);
   }
 }
 function rail(x:number,y:number,w:number){
   box(x,y,w,1,8);box(x,y+1,w,1,0);box(x,y+6,w,1,1);
   for(let i=0;i<w;i+=10)box(x+i,y,2,14,1);
   box(x,y+13,w,2,8);box(x,y+15,w,6,0);
 }
 function cable(x:number,y:number,u:number,v:number,sag:number){
   for(let i=x;i<u;i++){const t=(i-x)/(u-x);box(i,y+t*(v-y)+sag*4*t*(1-t),1,2,0);}
 }
 const sky=zone>=6;
 if(sky){
   for(let i=0;i<7;i++)box(0,i*14,256,144,i);
   for(let i=0;i<115;i++)box(rand(256),rand(60),1,1,6);
   disc(100,48,30,6);disc(100,48,24,12);
   for(let i=0;i<40;i++)box(rand(256),32+rand(40),rand(64),1+rand(3),rand(2)+4);
   for(let k=0;k<3;k++){
     for(let x=0;x<256;x++){
       const y=65+k*16+12*Math.sin(x/39+k)+6*Math.sin(x/11)+rand(3);
       box(x,y,1,100,4-k);if(x%4===0)pine(x,y+7,10+rand(15),4-k);
     }
   }
 }else{
   masonry(0,0,256,115,1);
   for(let i=0;i<3;i++)cable(0,rand(8),255,rand(7),8+rand(23));
 }
 switch(zone){
   case 1:{
     for(const x of [18,128,238]){
       for(const [r,c] of [[53,0],[51,3],[48,2],[43,1],[39,3],[37,0],[34,2],[31,3],[27,4],[22,5],[19,3],[18,1]])arch(x,75,r,c);
       for(let i=-8;i<=8;i++){
         const a=i*.19;line(x+Math.sin(a)*40,75-Math.cos(a)*40,x+Math.sin(a)*51,75-Math.cos(a)*51,1,2);
       }
       for(let i=-14;i<=14;i+=7)box(x+i,65,2,42,0);
       box(x-18,76,37,2,0);box(x-18,97,37,2,0);
       for(const s of [-1,1]){
         const p=x+s*45;
         masonry(p-7,75,15,37,2);box(p-9,73,20,4,4);box(p-9,77,20,2,0);
         lamp(p,83);
       }
     }
     pipe(31,13,87,7);pipe(211,8,64,2);
     for(const [x,y,w] of [[34,87,8],[212,64,5],[105,51,2],[142,48,1]]){
       box(x,y,w,111-y,4);box(x,y,1,111-y,6);box(x+3,y,1,111-y,5);
     }
     for(let i=0;i<78;i++){
       const x=rand(256);let y=rand(18);
       if(x>90&&x<167)y-=9;
       for(let j=0;j<y;j++){box(x,j*2,1,2,7);box(x+rand(5)-2,j*2,3,2,rand(3)===0?8:7);}
     }
     break;
   }
   case 2:{
     for(const x of [7,26,52,82,160,192,226,240])pipe(x,8+rand(8),108,7);
     box(79,20,98,90,0);box(83,22,90,86,3);
     for(const y of [25,38,95]){box(78,y,100,6,1);box(78,y,100,2,8);}
     for(const x of [98,128,158]){
       disc(x,32,8,1);disc(x,32,6,9);disc(x,32,5,12);line(x,34,x+rand(7)-3,29,1,2);
     }
     for(const [r,c] of [[36,0],[34,8],[31,7],[28,1],[26,10],[23,11],[20,12]])disc(128,74,r,c);
     for(let j=0;j<12;j++){const a=j*Math.PI/6;disc(128+Math.cos(a)*31,74+Math.sin(a)*31,2,1);}
     for(let i=-18;i<20;i+=6)box(127+i,74-Math.sqrt(24**2-i*i),3,Math.sqrt(24**2-i*i)*2,1);
     rail(0,73,77);rail(179,73,77);break;
   }
   case 3:{
     for(const x of [18,60,182,224]){box(x,0,14,110,0);box(x+2,0,4,110,3);lamp(x+6,43);}
     for(const [r,c] of [[47,0],[44,4],[40,2],[36,0],[33,3],[29,2],[26,1]])disc(128,68,r,c);
     for(let i=0;i<16;i++){
       const a=i*Math.PI/8,dx=Math.sin(a),dy=Math.cos(a);
       disc(128+dx*38,68+dy*38,2,0);
       if(i%2===0)line(126,66,125+dx*26,65+dy*26,4,5);
     }
     disc(128,68,16,0);disc(128,68,13,10);disc(128,68,10,1);disc(128,68,5,5);
     for(let i=0;i<10;i++){box(82+10*i,12,6,3,10);box(82+10*i,12,6,1,11);}
     for(const [x,y] of [[21,63],[49,85],[8,85],[180,85],[210,62],[218,85]]){
       box(x,y,32,23,0);box(x+2,y+2,28,18,3);box(x+2,y+2,28,2,5);
       for(const dx of [5,23])box(x+dx,y,4,22,1);
       box(x+12,y+7,8,6,8);box(x+14,y+8,4,2,11);
     }break;
   }
   case 4:{
     for(const x of [14,94,174]){
       arch(x+32,52,33,0);arch(x+32,52,30,3);arch(x+32,52,28,1);
       for(let i=0;i<9;i++)box(x+5,44+4*i,54,3,3);
       for(let i=0;i<28;i++){
         const y=77+rand(18);
         box(x+5+i*2,y,2,111-y,3+rand(3));box(x+5+i*2,y+rand(11),1,rand(17),6);
       }
       for(let i=0;i<35;i++)disc(x+5+rand(54),108+rand(6),rand(4),5+rand(2));
       lamp(x+32,32);pipe(x-11,7,114,2);
     }
     rail(0,45,256);cable(0,10,145,3,33);cable(145,3,256,19,14);break;
   }
   case 5:{
     for(let i=0;i<5;i++)disc(128,65,62-i*10,i+1);
     for(const x of [9,40,67,179,206,237]){
       box(x-4,0,19,107,0);box(x,0,11,107,2);
       box(x+3,23,5,69,8);box(x+4,24,2,65,9);for(let y=26;y<90;y+=14)box(x,y,11,3,1);
     }
     for(const y of [18,104]){
       disc(128,y,36,0,.29);disc(128,y-3,32,8,.27);disc(128,y-4,30,1,.27);
       box(121,Math.min(y,62),15,Math.abs(62-y),8);box(125,Math.min(y,62),7,Math.abs(62-y),11);
     }
     for(const r of [33,26,18]){disc(128,62,r,9);disc(128,62,r-2,3);}
     for(let i=-19;i<=19;i++){
       const w=Math.round((19-Math.abs(i))*.7);box(128-w,62+i,2*w+1,1,11);box(128,62+i,w,1,12);
     }
     for(const t of [-1,1])for(let i=-37;i<=37;i++)box(128+i,62+i*t*.35+Math.sin(i*.08)*8,2,1,12);
     rail(0,87,78);rail(178,87,78);break;
   }
   case 6:{
     for(const x of [143,162])box(x,52,4,63,0);
     for(let j=0;j<3;j++){line(144,55+j*16,163,71+j*16,0,2);line(163,55+j*16,144,71+j*16,0,2);}
     box(132,31,44,21,0);box(134,35,40,12,8);box(139,36,30,8,11);
     for(let x=139;x<172;x+=7)box(x,35,2,11,1);
     rail(127,41,54);
     for(let i=0;i<12;i++)box(129+i*2,31-i,51-i*4,1,1);
     box(164,9,2,19,0);box(163,8,4,2,10);cable(0,23,131,54,14);cable(180,54,256,14,8);
     for(const x of [20,42,62,81,184,212,246])pine(x,111,40+rand(45),1);break;
   }
   case 7:{
     masonry(56,73,146,42,1);
     for(const [x,y,w] of [[128,46,36],[72,55,26],[181,43,30],[153,32,19],[101,64,19]]){
       masonry(x-w/2,y,w,67,1);box(x-w/2,y,w,4,3);
       for(let j=0;j<w;j+=7)box(x-w/2+j,y-6,5,6,2);
       for(let j=5;j<w-3;j+=8)box(x-w/2+j,y+10,2,8,11);
       box(x-1,y-22,2,22,0);box(x+1,y-22,11,6,10);box(x+12,y-19,7,5,10);
     }
     arch(128,94,18,4);arch(128,94,15,0);arch(128,94,10,10);arch(128,96,7,11);
     for(const x of [96,160])lamp(x,85);
     for(const x of [29,52,206,223])pine(x,115,36+rand(50),1);break;
   }
 }
 // Broken reflections across the water, clipped by the foreground banks.
 for(let y=111;y<144;y++)for(let x=0;x<256;){
   const w=2+rand(11),sx=Math.min(255,Math.max(0,x+rand(12)-5));
   const c=pixels[(109-(y-111)*2)*256+sx];
   box(x,y,w,1,rand(3)===0?Math.max(0,c-1):rand(3));x+=w;
 }
 for(let i=0;i<130;i++)box(rand(256),111+rand(32),rand(11),1,rand(4)+1);
 for(const side of [0,1]){
   for(let j=0;j<19;j++){
     const w=rand(32)+16+j*3;
     box(side?256-w:0,107+2*j,w,3,j%3===0?2:0);
   }
   if(sky){pine(side?229:21,124,122,0);pine(side?210:42,124,74,0);}
   else{pipe(side?239:3,14,135,1);cable(side?176:0,0,side?256:80,2,30);}
 }
 for(let j=0;j<72;j++)box(rand(256),18+rand(97),1,rand(2)+1,rand(4)===0?12:5);
 const paths=colors[zone-1].map(()=>""), palette=colors[zone-1];
 for(let y=0;y<144;y++)for(let x=0;x<256;){
   const start=x,c=pixels[y*256+x++];
   while(x<256&&pixels[y*256+x]===c)x++;
   paths[c]+="M"+start+" "+y+"h"+(x-start)+"v1H"+start+"Z";
 }
 return paths.map((d,i):[string,string]=>[palette[i],d]);
}

export const DungeonZoneBackdrop=memo(function DungeonZoneBackdrop({zone}:{zone:number}){
 let plate=plates.get(zone);
 if(!plate){plate=drawPlate(zone);plates.set(zone,plate);}
 return <svg className="dungeon-zone-art" aria-hidden="true" viewBox="0 0 256 144" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
   {plate.map(([ink,d])=><path key={ink} d={d} fill={"#"+ink}/>)}
 </svg>;
});
