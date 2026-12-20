import {abs,clamp,hypot,mix,DEPTH,stride} from './math';
import {stepPosition,treads} from './spiral';
import {beacon} from './coast';
import type {World,Input} from './world';

export const homes=[
 {x:1032,y:-930,name:'Дом рыбака',roof:0},
 {x:1357,y:-940,name:'Лавка снастей',roof:1},
 {x:930,y:-1150,name:'Мастерская',roof:2},
 {x:1363,y:-1170,name:'Дом картографа',roof:3},
 {x:939,y:-506,name:'Кухня',roof:1},
 {x:1185,y:-530,name:'Постоялый двор',roof:3},
 {x:1431,y:-539,name:'Дом капитана',roof:0},
 {x:1040,y:-314,name:'Ткацкая',roof:2},
 {x:1294,y:-302,name:'Дом садовника',roof:1},
 {x:beacon.x-176,y:beacon.y+57,name:'Дом смотрителя',roof:3},
 {...beacon,name:'Маяк',roof:0,tower:true}
];
export type House=typeof homes[number];
export type Item='bed'|'desk'|'bench'|'chart'|'plant'|'chest'|'stove'|'rack'|'loom'|'stairs'|'lens'|'shelf'|'radio';
export type Furnishing={item:Item;x:number;y:number;rx:number;ry:number};
const plans:Item[][]=[
 ['bed','rack','bench','chest','plant'],
 ['rack','shelf','desk','chest','rack'],
 ['shelf','rack','bench','bench','chest'],
 ['chart','shelf','desk','plant','chest'],
 ['stove','shelf','bench','plant','bench'],
 ['bed','bed','desk','chest','plant'],
 ['bed','radio','desk','rack','chest'],
 ['loom','shelf','bench','loom','plant'],
 ['plant','shelf','desk','plant','plant'],
 ['radio','bed','desk','plant','shelf'],
 ['radio','stairs','chart','chest','rack'],
 ['rack','stairs','lens','radio','chest']
];
const sizes:Record<Item,[number,number]>={
 bed:[33,16],desk:[32,12],bench:[32,12],chart:[31,12],plant:[12,7],chest:[19,9],
 stove:[24,12],rack:[26,10],loom:[29,11],stairs:[29,15],lens:[27,17],shelf:[29,12],radio:[27,10]
};
function layout(plan:number){
 const mirror=plan<10&&plan%3===0?-1:1;
 return plans[plan].map((item,i)=>{
   const [x,y]=[[-108,-39],[106,-41],[plan===11?0:(plan%3-1)*23,plan===11?2:-8],[-125,52],[123,48]][i];
   const [rx,ry]=sizes[item];
   return {item,x:x*mirror,y,rx,ry};
 });
}
export function entrance(w:World){
 if(w.winter||w.buggy?.driving||w.swimming||w.jump||w.roll||w.revive)return;
 return homes.find(h=>abs(w.x-h.x)<39&&w.y>=h.y-2&&w.y<h.y+53);
}
export class Room {
 upper=false;
 climb?:{time:number;down:boolean;x:number;y:number};
 get tread(){
   if(!this.climb)return;
   const q=clamp((this.climb.time-.34)/2.16);
   return (this.climb.down?1-q:q)*treads;
 }
 get shade(){
   const i=this.tread;
   return i===undefined?0:clamp(1-Math.abs(i-16)/2);
 }
 setFloor(upper:boolean){
   this.upper=upper;this.plan=upper?11:10;this.items=layout(this.plan);
 }
 plan:number;
 items:Furnishing[];
 constructor(readonly home:House){
   this.plan=homes.indexOf(home);this.items=layout(this.plan);
 }
 prompt(w:World){
   if(this.climb)return '';
   if(this.home.tower&&hypot(w.x-106,w.y+41)<60)return this.upper?'Вниз':'К линзе';
   if(!this.upper&&abs(w.x)<52&&w.y>36)return 'На улицу';
   return '';
 }
 use(w:World){
   if(!this.prompt(w))return;
   if(w.y>36){
     w.room=undefined;w.x=this.home.x;w.y=this.home.y+26;w.angle=Math.PI/2;
   }else{
     this.climb={time:0,down:this.upper,x:w.x,y:w.y};
   }
   w.vx=w.vy=0;w.emit('tool',w.x,w.y,.4,.7);
 }
 move(w:World,k:Input,dt:number){
   if(this.climb){
     const m=this.climb,prev=this.tread!;
     m.time+=dt;
     const i=this.tread!;
     if(this.upper!==(i>=16))this.setFloor(i>=16);
     const p=stepPosition(i);
     const a=clamp(m.time/.34),end=clamp((m.time-2.5)/.25);
     const x=mix(mix(m.x,this.upper?106:p.x,a),106,end);
     const y=mix(mix(m.y,this.upper?-20:p.y,a),-7,end);
     if(hypot(x-w.x,y-w.y)>.01)w.angle=Math.atan2(y-w.y,x-w.x);
     w.x=x;w.y=y;w.gait=.93;w.steps+=dt*4.16;
     if(Math.floor(i)!==Math.floor(prev))w.emit('tool',x,y,.17,1.12+.09*(Math.floor(i)%2));
     if(m.time>=2.75){this.climb=undefined;w.gait=0;w.angle=Math.PI/2}
     return;
   }
   const ox=w.x,oy=w.y,len=hypot(k.x,k.y),speed=(k.sprint?103:64)/Math.max(1,len);
   if(len>.1)w.angle=Math.atan2(k.y,k.x);
   w.vx=mix(w.vx,k.x*speed,dt*22);w.vy=mix(w.vy,k.y*speed,dt*22);
   w.x+=w.vx*dt;w.y+=w.vy*dt*DEPTH;
   for(const p of this.items)w.collide(p.x,p.y,9,p.rx,p.ry/DEPTH);
   w.y=clamp(w.y,-57,75);
   const edge=158-(this.home.tower?Math.max(0,abs(w.y)-26)*.85:0);
   w.x=clamp(w.x,-edge,edge);
   const d=hypot(w.x-ox,(w.y-oy)/DEPTH);
   w.gait=mix(w.gait,clamp(d/dt/44),dt*19);
   const last=w.steps;w.steps+=d/stride;
   if(Math.floor(last*2)!==Math.floor(w.steps*2))w.emit('sand',w.x,w.y,.21,.76);
 }
}
export function interact(w:World){
 if(w.room){w.room.use(w);return true}
 const house=entrance(w);
 if(!house)return false;
 w.emit('tool',w.x,w.y,.42,.71);
 w.room=new Room(house);w.x=0;w.y=54;w.vx=w.vy=w.z=w.punch=w.shakeCam=w.run=w.immersion=0;
 w.armed=w.equip=false;w.reload=undefined;w.sinceShot=10;w.angle=-Math.PI/2;
 return true;
}
