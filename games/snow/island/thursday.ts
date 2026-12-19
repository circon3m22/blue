import {dot,disk,stroke,poly,halo,sheet,type C} from './pixels';
import {cos,sin,round,rng} from '../lab/math';

const hull='#132136',steel='#294462',teal='#297080',shine='#76c1c0',rust='#8d3034',red='#ed512d',orange='#ff9b3c',white='#fff1bf',shade='#bb967a';
let hullArt:HTMLCanvasElement|undefined;
// Registry lettering and fittings are baked once, leaving the radar, light,
// pennant, engine smoke and waterline free to move independently.
function paintHull(){
 const g=sheet(208,110),R=rng(2492);
 g.translate(104,101);
 const bar=(c:string,x:number,y:number,w=1,h=1)=>dot(g,c,x,y,w,h);
 const rod=(x:number,y:number,u:number,v:number)=>stroke(g,hull,x,y,u,v);
 // Foremast, stays, VHF antennae and exhaust stack
 rod(-80,-28,-2,-86);rod(-1,-85,78,-31);rod(9,-45,68,-56);
 bar(hull,23,-66,15,36);bar(rust,25,-62,11,28);bar(red,25,-61,6,27);
 bar(white,25,-56,11,5);bar(hull,21,-67,19,4);bar(steel,22,-66,12);
 bar(hull,0,-92,3,46);bar(white,0,-92,1,43);
 rod(-28,-56,-31,-79);rod(-23,-56,-21,-73);
 for(const y of [-82,-69]){bar(hull,-9,y,23,2);bar(white,-9,y,18)}
 for(const x of [15,48,65]){
   bar(hull,x,-39,18,17);bar('#99543e',x+1,-38,16,14);bar('#ca8651',x+2,-37,10,12);
   bar(white,x+3,-36,9,9);bar(red,x+6,-35,3,7);bar(red,x+4,-33,7,3);
 }
 // Raised pilothouse with slanted windscreens
 poly(g,hull,[-50,-58],[21,-58],[21,-42],[41,-42],[41,-24],[-57,-24],[-46,-38]);
 poly(g,shade,[-48,-56],[19,-56],[19,-40],[39,-40],[39,-24],[-54,-24],[-44,-38]);
 poly(g,white,[-48,-56],[8,-56],[8,-40],[32,-40],[32,-25],[-54,-25],[-44,-37]);
 bar(hull,-54,-60,79,5);bar(red,-53,-59,77,3);bar(orange,-53,-59,71);
 for(let i=0;i<5;i++){
   const x=-45+13*i;
   const skew=i===0?3:0;
   poly(g,hull,[x,-54],[x+11,-54],[x+11,-41],[x+skew,-41]);
   poly(g,teal,[x+2,-53],[x+10,-53],[x+10,-43],[x+skew+1,-43]);
   bar(steel,x+2,-53,8,4);stroke(g,shine,x+5,-47,x+9,-51);
   bar('#c0f6db',x+8,-51,2);
 }
 bar(rust,-43,-40,63,2);
 for(let j=-42;j<31;j+=10){bar(hull,j,-36,7,7);bar('#4c97a4',j+1,-35,5,4);bar(white,j+4,-35,2)}
 for(const x of [-10,31]){
   disk(g,hull,x,-32,7);disk(g,red,x,-32,6);bar(white,x-6,-33,13,3);bar(white,x-1,-38,3,13);disk(g,steel,x,-32,3);
 }
 // Raked bow and curved sheer. A thin strip of red antifouling at the keel.
 for(let x=-96;x<=92;x++){
   const y=round(-26-11*(Math.max(0,-x-30)/66)**2-3*(Math.max(0,x-52)/40)**2);
   const bottom=round(3-35*(Math.max(0,-x-67)/30)**1.3-20*(Math.max(0,x-67)/26)**2);
   if(bottom<=y)continue;
   bar(hull,x,y,1,bottom-y+1);
   const h=bottom-y;
   if(h<6)continue;
   bar(steel,x,y+3,1,h-5);
   bar(x<-50?shine:teal,x,y+3,1,Math.min(h-5,8));
   bar(white,x,y+2);
   bar(x<-41?orange:red,x,y+5,1,3);
   if(h>10)bar(rust,x,bottom-4,1,3);
   if(R()<.3&&h>17)bar('#11243765',x,y+10,1,2+R()*5);
 }
 for(let x=-83;x<91;x+=11){
   const y=-25-10*(Math.max(0,-x-36)/50)**2;
   rod(x,y,x,y-9);stroke(g,hull,x,y-9,x+11,y-9+(x<-40?2:0));bar(white,x,y-10,9);
 }
 for(const x of [-53,-36,25,46,71]){
   rod(x-4,-26,x,-17);rod(x+4,-26,x,-17);
   disk(g,hull,x,-14,6,7);disk(g,steel,x,-15,4,5);disk(g,hull,x,-15,3,4);disk(g,teal,x,-15,2,3);
 }
 for(let i=0;i<7;i++){
   const mask=[0b101101111001001,0b111100110100111,0b111010010010010,0b110101110101110,0b111100110100111,0b110101110100100,0b111100100100100][i];
   for(let j=0;j<15;j++)if(mask&(1<<(14-j)))bar(white,-19+5*i+j%3,-15+Math.floor(j/3));
 }
 disk(g,hull,-74,-22,3);bar(white,-75,-23,2);
 return g.canvas;
}
export function thursday(g:C,t:number,light:boolean){
 g.drawImage(hullArt??=paintHull(),-104,-101);
 const rotor=round(11*cos(t*4));
 stroke(g,white,-17-rotor,-65,-17+rotor,-65,2);dot(g,hull,-17,-65,2,6);
 for(let i=0;i<21;i++){
   const y=-89+sin(i*.39-t*6)*i*.09+i*.08;
   dot(g,red,i+3,y,1,8-i*.27);dot(g,orange,i+3,y,1,2);
 }
 if(light){
   for(let i=0;i<5;i++){const x=-41+i*13;dot(g,orange,x,-52,5,8);dot(g,white,x+1,-51,3,6);halo(g,x+2,-48,16,'#ffb74466')}
   halo(g,1,-93,11,'#ff503aaa');dot(g,red,0,-94,3,3);
   halo(g,-49,-32,22,'#ffdb7399');dot(g,white,-51,-34,4,4);
 }
}
