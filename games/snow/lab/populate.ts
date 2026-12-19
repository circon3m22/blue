import {homes} from './buildings';
import {seaDistance,trail,delta,height,beacon} from './coast';
import {rng,abs,sin,floor,noise} from './math';
import type {PropKind} from './world';

type Place=(kind:PropKind,x:number,y:number,r:number,scale?:number,variant?:number)=>void;
export function populate(add:Place){
 const R=rng(529042),pick=(n:number)=>floor(R()*n);
 for(let y=-3340;y<=110;y+=55)for(let x=-2200;x<2210;x+=65){
   const u=x+pick(55),v=y+pick(45),d=seaDistance(u,v);
   if(v>-309&&abs(u)<1100||trail(u,v)<50)continue;
   const swamp=delta(u,v)>.45,high=height(u,v)>9;
   if(high){
     const level=height(u,v);
     if(R()<.46){
       const scale=.8+R()*1.7;
       add('stone',u,v,11,scale);
       for(let z=0;z<3;z++){
         const a=u+pick(64)-32,b=v+pick(30)-15;
         if(trail(a,b)>46)add('stone',a,b,9,.35+R()*.66);
       }
     }
     if(R()<.46)add('green',u-4,v,0,.4+R()*.52,13);
     if(level<62&&R()<.09)add('palm',u+4,v-14,6,.86,5);
     continue;
   }
   const port=u>811&&u<1770&&v>-1308&&v<-199;
   const cape=abs(u-beacon.x)<290&&abs(v-beacon.y)<166;
   if(port||cape)continue;
   if(d>-18&&!swamp){
     if(v<-670&&d<72&&R()<.39){
       add('stone',u,v,11,.83+R()*1.7);
       add('stone',u+16,v+7,7,.47+R()*.5);
     }
     continue;
   }
   if(swamp&&d>21)continue;
   const forest=d<-136&&v<-490&&!swamp&&v>-2810;
   const dense=noise(u/175,v/189);
   if(R()<(swamp?.57:forest?.42+dense*.62:.35)){
     const k=swamp?10+pick(8):forest&&R()<.82?6+pick(4):pick(4);
     const size=.76+R()*.48;
     const clearance=trail(u,v-(k<6?64:82)*size);
     if(clearance>=(k<6?43:58)*size+16)add('palm',u,v,swamp?10:7,size,k);
     else add('green',u,v,0,size,13);
   }else if(R()<.09){
     add('stone',u,v,10,.88+R()*1.51);
   }
   if(d<0){
     for(let j=0;j<(forest||swamp?3:2);j++){
       const a=u+pick(60)-30,b=v+pick(44)-22;
       if(seaDistance(a,b)<-4&&trail(a,b)>32)add('green',a,b,0,.61+R()*.71,R()<.52?12+pick(5):pick(12));
     }
   }
 }
 // A fish market stands to one side of the main path, clear of the pier.
 for(const [a,b,k] of [[1322,-844,0],[1431,-729,1],[1106,-848,2],[1258,-729,1]]){
   add('gear',a,b,17,1,3+k);
 }
 const {x,y}=beacon;
 for(const side of [-1,1])for(let i=0;i<14;i++){
   const u=x+side*(134+pick(103)),v=y+pick(200)-135;
   if(side<0&&v>y-50)continue;
   add('stone',u,v,11,.58+R()*2.2);
   if(seaDistance(u,v)<-15)add('green',u+14,v,0,1.3,12+pick(5));
 }
 for(const [id,home] of homes.entries()){
   const {x:a,y:b,roof:k}=home;
   if(home.tower){add('tower',a,b,29,2.1,0);continue}
   add('hut',a,b,43,1.94,id);
   const side=trail(a+92,b)>59?1:-1;
   if(trail(a+side*92,b+9)>47)add('gear',a+side*92,b+9,8,1.12,k%3);
   add('green',a-77,b+9,0,1.18,14);
   add('green',a+70,b+4,0,1.18,k);
   if(trail(a-113,b-26)>57&&seaDistance(a-113,b-26)<-16)add('palm',a-113,b-26,7,1.18,k);
 }
 for(const [a,b,k] of [[1464,-832,0],[1472,-769,2],[1552,-817,1],[1607,-784,0],[1683,-817,2],[1373,-830,1]])add('gear',a,b,7,1,k);
 for(const [a,b,k] of [[1580,-844,0],[1650,-747,1],[1714,-886,2],[1575,-985,2],[1660,-664,0]]){
   add('boat',a,b,21,1,k);
 }
}
