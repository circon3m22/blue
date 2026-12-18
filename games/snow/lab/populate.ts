import {seaDistance,trail,delta,ridge,beacon} from './coast';
import {rng,abs,sin,floor,noise} from './math';
import type {PropKind} from './world';

type Place=(kind:PropKind,x:number,y:number,r:number,scale?:number,variant?:number)=>void;
export function populate(add:Place){
 const R=rng(529042),pick=(n:number)=>floor(R()*n);
 // The higher ledge is broken by two saddle crossings. Keep all approaches
 // wide enough for a turning buggy, including between the fishing cabins.
 for(let x=-957;x<-265;x+=36+pick(18)){
   const y=-2170+322*Math.sqrt(1-((x+552)/498)**2)+sin(x*.037)*13;
   if(trail(x,y)<86)continue;
   add('bluff',x,y,29,.94+R()*.38,pick(4));
   for(let j=0;j<4;j++)add('stone',x+R()*50-25,y+R()*28,9,.6+R()*.7);
 }
 for(let y=-3340;y<=110;y+=55)for(let x=-2200;x<2210;x+=65){
   const u=x+pick(55),v=y+pick(45),d=seaDistance(u,v);
   if(v>-309&&abs(u)<1100||trail(u,v)<50)continue;
   const swamp=delta(u,v)>.45,high=v<-1550&&v>-2700&&u<80&&u>-1150&&ridge(u,v)<130;
   const port=u>989&&u<1770&&v>-1170&&v<-492;
   const cape=abs(u-beacon.x)<158&&abs(v-beacon.y)<124;
   if(port||cape)continue;
   if(d>-18&&!swamp){
     if(v<-670&&d<72&&R()<.39){
       add('stone',u,v,11,.83+R()*1.7);
       add('stone',u+16,v+7,7,.47+R()*.5);
     }
     continue;
   }
   if(swamp&&d>21)continue;
   const forest=d<-136&&v<-490&&!high&&!swamp&&v>-2810;
   const dense=noise(u/175,v/189);
   if(R()<(swamp?.72:forest?.42+dense*.62:high?.21:.35)){
     const k=swamp?10+pick(3):forest&&R()<.82?6+pick(4):high?4+pick(2):pick(4);
     const size=.76+R()*.48;
     const clearance=trail(u,v-(k<6?64:82)*size);
     if(clearance>=(k<6?43:58)*size+16)add('palm',u,v,swamp?10:7,size,k);
     else add('green',u,v,0,size,13);
   }else if(R()<(high?.58:.09)){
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
 add('tower',x,y,31,1,0);
 add('hut',x-100,y+22,27,.81,3);
 for(const side of [-1,1])for(let i=0;i<10;i++){
   const u=x+side*(115+pick(73)),v=y+pick(172)-110;
   add('stone',u,v,11,.58+R()*2.2);
   if(seaDistance(u,v)<-15)add('green',u+14,v,0,1.3,12+pick(5));
 }
 for(const [a,b,k] of [[1085,-936,1],[1277,-909,0],[1400,-886,2],[1340,-664,3],[1080,-602,0],[1305,-1061,2],[1419,-1031,1],[1191,-667,1],[1389,-531,0]]){
   add('hut',a,b,42,1,k);
   add('gear',a+52,b+9,8,1,k%3);
   add('green',a-43,b+4,0,1.08,14);
   if(trail(a-60,b-12)>48)add('palm',a-60,b-12,7,.9,k);
 }
 for(const [a,b,k] of [[1464,-832,0],[1472,-769,2],[1552,-817,1],[1607,-784,0],[1683,-817,2],[1373,-830,1]])add('gear',a,b,7,1,k);
 for(const [a,b,k] of [[1580,-844,0],[1650,-747,1],[1714,-886,2],[1575,-985,2],[1660,-664,0]]){
   add('boat',a,b,21,1,k);
 }
}
