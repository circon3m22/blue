// Canonical beach crabs and original, hand-laid sprites for Korda's signalkeepers.
// These are raster art frames only: encounter timings and hit regions live in combat.ts.
import {crabArt} from '../lab/crabs';
import {box,line,oval,type Ctx} from '../lab/ground';
type Picture={image:HTMLCanvasElement;ox:number;oy:number};
type Role='crab'|'blueCrab'|'runner'|'bulwark'|'weaver'|'warden';
type Pose='warn'|'open'|'stun'|'snap'|'walk'|'idle';
const sprites=new Map<string,Picture>();
const navy='#323043',black='#272637',warm='#d6a86a',ivory='#fff0bb';
function sprite(w:number,h:number,ox:number,oy:number,paint:(g:Ctx)=>void):Picture{
 const image=document.createElement('canvas');image.width=w;image.height=h;
 const g=image.getContext('2d')!;g.translate(ox,oy);paint(g);
 return {image,ox,oy};
}
function loadBeachCrabs(){
 crabArt({add:(key,w,h,ox,oy,paint)=>{
  sprites.set(key,sprite(w,h,ox,oy,paint));return {u:0,v:0,w,h,ox,oy};
 }});
}
const metal={dark:'#43555b',mid:'#668778',light:'#9eb489',gleam:'#e1cf9b',rust:'#9b694e'};
const copper={dark:'#663f44',mid:'#a36355',light:'#da9565',gleam:'#ffcf8a',rust:'#793f43'};
const teal={dark:'#314555',mid:'#426777',light:'#709d93',gleam:'#a4c7a2',rust:'#9e6748'};
function pixelPoly(g:Ctx,colour:string,p:number[]){
 const ys=p.filter((_,i)=>i&1);
 for(let y=Math.floor(Math.min(...ys));y<Math.ceil(Math.max(...ys));y++){
  const xs:number[]=[];
  for(let i=0;i<p.length;i+=2){
   const j=(i+2)%p.length,ay=p[i+1],by=p[j+1];
   if((ay<=y+.5)!==(by<=y+.5))xs.push(p[i]+(p[j]-p[i])*((y+.5-ay)/(by-ay)));
  }
  xs.sort((a,b)=>a-b);
  for(let i=0;i+1<xs.length;i+=2)box(g,colour,Math.round(xs[i]),y,Math.max(1,Math.round(xs[i+1])-Math.round(xs[i])));
 }
}
function bolt(g:Ctx,x:number,y:number,lit=false){
 box(g,navy,x,y,3,3);box(g,lit?ivory:warm,x,y,2,2);
}
function keeper(g:Ctx,pose:Pose,gait:number){
 const open=pose==='open',warn=pose==='warn'||pose==='snap';
 // Round cast feet, four overlapping shutter plates, enamel numberplate, optical dial.
 for(const s of [-1,1]){
  const y=gait*s;
  line(g,navy,7*s,-16,16*s,-3+y,7);box(g,navy,s===1?10:-21,-3+y,11,5);
  line(g,metal.rust,9*s,-16,16*s,-5+y,3);box(g,warm,s===1?13:-20,-3+y,6,2);
 }
 pixelPoly(g,black,[-16,-39,-9,-46,10,-46,18,-39,18,-17,13,-8,-14,-8,-19,-18]);
 pixelPoly(g,metal.dark,[-15,-37,-8,-44,8,-44,16,-37,16,-19,11,-9,-12,-9,-17,-19]);
 box(g,metal.light,-9,-45,17,3);box(g,metal.rust,-10,-15,21,6);
 bolt(g,-12,-13);bolt(g,9,-14);
 oval(g,navy,0,-28,12,12);oval(g,metal.gleam,0,-28,10,10);
 oval(g,open?'#ffcd72':warn?'#b25753':'#3e5b61',0,-28,8,8);
 oval(g,open?'#ffe9ae':'#293844',0,-28,5,6);
 box(g,open?'#fffbd9':'#99b1a3',-3,-32,5,3);
 box(g,open?'#fffef0':navy,-2,-27,4,5);
 for(const side of [-1,1]){
  g.save();g.scale(side,1);g.translate(open?9:0,-(open?2:0));
  pixelPoly(g,navy,[1,-44,14,-45,21,-40,21,-22,13,-12,4,-13,4,-23,10,-29,3,-34]);
  pixelPoly(g,metal.mid,[2,-43,14,-43,19,-39,19,-23,13,-14,5,-15,5,-23,12,-29,5,-35]);
  pixelPoly(g,metal.light,[3,-42,14,-42,18,-39,17,-34,13,-34,11,-36,6,-36]);
  box(g,metal.gleam,7,-42,6,1);line(g,metal.dark,17,-31,17,-24,2);
  box(g,metal.rust,11,-19,7,2);bolt(g,14,-27,warn);bolt(g,9,-18);
  if(open){box(g,ivory,3,-33,2,9);box(g,'#f8bb6e',5,-29,2,4);}
  g.restore();
 }
 line(g,navy,-7,-45,-10,-53,3);box(g,metal.light,-11,-55,4,4);
 box(g,navy,-6,-53,11,5);box(g,warn?'#ffd27e':'#d18b66',-5,-52,8,2);
 box(g,black,-6,-8,13,5);for(let n=0;n<3;n++)box(g,n===0||open?ivory:metal.mid,-4+n*4,-7,2,2);
}
function scout(g:Ctx,kind:Role,pose:Pose,gait:number){
 const shield=kind==='bulwark',bell=kind==='weaver',m=shield?metal:bell?teal:copper;
 const warn=pose==='snap'||pose==='warn',open=pose==='open'||pose==='stun';
 for(const side of [-1,1]){
  const d=gait*side;line(g,black,side*4,-13,side*(7+d),-3+d,4);
  line(g,m.rust,side*4,-12,side*(7+d),-5+d,2);
  box(g,navy,side*(7+d)-3,-4+d,7,4);box(g,warm,side*(7+d)-3,-4+d,5,1);
 }
 pixelPoly(g,black,[-11,-29,-7,-38,3,-39,9,-35,12,-24,10,-8,-10,-8,-13,-18]);
 pixelPoly(g,m.mid,[-10,-29,-6,-37,2,-38,8,-34,10,-24,8,-10,-8,-10,-11,-18]);
 pixelPoly(g,m.light,[-9,-28,-5,-35,3,-36,7,-33,7,-30,3,-27,-7,-25]);
 box(g,m.gleam,-5,-35,6,2);box(g,m.dark,-9,-17,17,5);box(g,m.rust,-8,-12,16,2);
 box(g,navy,-6,-25,14,7);box(g,warn?'#ffd16a':'#d0e6b1',1,-24,5,3);box(g,ivory,2,-24,2,2);bolt(g,-8,-15);bolt(g,6,-15);
 if(shield){
  const x=open?10:4;
  g.save();g.translate(x,-1);pixelPoly(g,black,[-5,-31,6,-34,14,-29,13,-15,7,-6,-2,-9,-6,-19]);
  pixelPoly(g,metal.mid,[-4,-30,6,-32,12,-28,11,-16,6,-8,-1,-10,-4,-20]);
  line(g,metal.light,-2,-29,7,-31,2);line(g,metal.gleam,9,-27,7,-17,2);
  box(g,metal.dark,4,-24,3,10);bolt(g,4,-23,warn);bolt(g,7,-12);
  g.restore();
 }else if(bell){
  line(g,navy,0,-37,0,-46,3);box(g,'#eff0b3',-3,-47,6,3);
  pixelPoly(g,navy,[-10,-23,-10,-15,-14,-10,-14,-5,13,-5,13,-9,8,-16,8,-23]);
  pixelPoly(g,teal.light,[-9,-22,7,-22,7,-16,11,-10,11,-7,-12,-7,-12,-10,-9,-15]);
  box(g,warm,-13,-8,26,2);box(g,navy,-2,-6,5,6);box(g,warn?ivory:warm,-1,-5,3,4);
  if(warn){box(g,warm,-17,-24,3,8);box(g,warm,14,-24,3,8);}
 }else{
  line(g,navy,-6,-36,-13,-42,4);line(g,copper.gleam,-7,-37,-13,-41,2);
  box(g,warn?ivory:'#fa9f64',-15,-43,3,4);box(g,'#d3c7a1',-8,-21,5,4);
  line(g,navy,6,-16,14,-10,4);line(g,copper.light,7,-16,15,-11,2);bolt(g,12,-11,warn);
 }
}
export function paintEnemyPixel(g:Ctx,enemy:{kind:Role;phase:string;steps:number;vx:number;flash:number},w:number){
 const crab=enemy.kind==='crab'||enemy.kind==='blueCrab';
 const phase=enemy.phase,walking=phase==='walk';
 if(crab){
  if(!sprites.has('crab00'))loadBeachCrabs();
  const i=phase==='wind'?3:phase==='strike'?4:phase==='stun'||enemy.flash?5:walking?1+Math.floor(enemy.steps*.27)%2:0;
  const picture=sprites.get('crab'+Number(enemy.kind==='blueCrab')+i)!;
  g.drawImage(picture.image,-picture.ox,-picture.oy);return;
 }
 const pose:Pose=phase==='strike'?'snap':phase==='wind'?'warn':phase==='open'||phase==='rest'?'open':phase==='stun'?'stun':walking?'walk':'idle';
 const gait=walking?Math.floor(enemy.steps*.24)%2?2:-2:0;
 const kind=enemy.kind,key=kind+':'+pose+':'+gait;
 let picture=sprites.get(key);
 if(!picture){picture=sprite(60,64,30,58,p=>kind==='warden'?keeper(p,pose,gait):scout(p,kind,pose,gait));sprites.set(key,picture);}
 if(kind==='warden'&&pose==='open')g.translate(0,-Math.floor(w*1.6));
 if(enemy.vx<-.1&&kind!=='warden')g.scale(-1,1);
 g.drawImage(picture.image,-picture.ox,-picture.oy);
}
