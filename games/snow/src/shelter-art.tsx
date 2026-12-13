import {pixels,type Pixels} from './winter-pixels';
import type {CABIN_FURNITURE} from './snow-map';

type FurnitureLayer=(typeof CABIN_FURNITURE)[number]['layer'];
export type ShelterLayer='floor'|'exterior'|'front'|FurnitureLayer;
export const shelterSprites:Record<ShelterLayer,readonly [number,number,number,number]>={
  exterior:[-238,-364,492,410],floor:[-182,-294,364,326],front:[-178,-28,356,64],
  bed:[-46,-90,92,150],stove:[-42,-144,86,184],desk:[-70,-112,144,148],
  woodbox:[-38,-54,76,80],cupboard:[-32,-122,68,156],chair:[-28,-76,56,104],'coat-rack':[-34,-120,68,144],
};
const ink='#281f30',shadow='#402432',mahogany='#673136',rust='#904031',cedar='#b7613a',oak='#d08a50',honey='#efb86d',cream='#ffe8a6';
const slate='#415574',blue='#718fad',ice='#abc9dc',powder='#d7e9ef',snow='#fffef1';
const metal='#313146',steel='#505467',tin='#86889a',sage='#427573',teal='#23435a',mint='#79a495';
const red='#a43437',scarlet='#de5539',flame='#ff862c',sun='#ffce61';

function planks(p:Pixels,x:number,y:number,w:number,rows:number,h:number,light=false){
  const {r,dice}=p;
  for(let i=0;i<rows;i++){
    const v=y+i*h;
    r(ink,x,v,w,h);
    r(light?rust:mahogany,x,v,w,h-1);
    r(light?[cedar,'#ba603e','#c36d40'][dice(3)]:['#894035','#a34f36','#843e32'][dice(3)],x,v,w,h-2);
    r(light?oak:cedar,x,v,w,1);
    for(let j=0;j<w/5;j++){
      const len=2+dice(10),xx=x+dice(w-len);
      r(dice(2)?'#33192b48':'#ffd78827',xx,v+1+dice(h-3),len);
    }
    const knot=x+5+dice(w-11);
    r(shadow,knot-1,v+2,3,2);r(oak,knot-2,v+4,4);
  }
}
function snowcap(p:Pixels,x:number,y:number,w:number,h=3){
  const {r,dice}=p;
  for(let dx=0;dx<w;){
    const len=Math.min(3+dice(8),w-dx),top=y-dice(3);
    r(blue,x+dx,top+2,len,h+2);r(ice,x+dx,top+1,len,h+1);
    r(powder,x+dx,top,len,h);r(snow,x+dx,top,len,1);
    dx+=len;
  }
}
function logEnd(p:Pixels,x:number,y:number,size:number){
  const {oval,r}=p;
  oval(ink,x,y,size+1,size+1);
  oval(cedar,x,y,size,size);
  oval(oak,x-1,y-1,size-1,size-1);
  r(mahogany,x-1,y,2);r(honey,x-1,y-size+1,2);
}
function porchWindow(p:Pixels,x:number,y:number){
  const {r,bloom,oval}=p;
  r(ink,x-19,y-19,39,39);r(cedar,x-17,y-18,35,34);r(honey,x-16,y-17,33);
  for(const s of [-1,1]){
    const u=s===-1?x-25:x+18;
    r(ink,u-1,y-15,9,32);
    r(sage,u,y-14,7,29);r(mint,u,y-14,1,29);
    for(let j=0;j<6;j++)r(teal,u,y-12+j*5,7,2);
    r(tin,u+3,y+11,2);
  }
  r(shadow,x-15,y-15,31,31);
  for(let row=0;row<2;row++)for(let col=0;col<3;col++){
    const u=x-14+col*10,v=y-14+row*15;
    r(flame,u,v,8,13);r(sun,u+1,v+1,7,11);
    r(row===0?'#fff5b4':cream,u+1,v+1,5,8);
    r('#fffbd2',u+1,v+1,2,5);
    r(oak,u-1,v+1,1,13);
  }
  for(const s of [-1,1]){
    for(let j=0;j<27;j++)r(j%4===0?red:'#83322e',x+s*14-(s>0?Math.abs(14-j)>>1:0),y-13+j,1+(Math.abs(14-j)>>1));
    r(honey,x+s*14-2,y,4,2);
  }
  r(ink,x-21,y+15,43,5);r(cedar,x-21,y+15,43,2);
  snowcap(p,x-21,y+12,43,2);snowcap(p,x-20,y-20,41,2);
  oval(rust,x+4,y+11,3,2);r(mahogany,x+4,y+5,1,7);
  r(sage,x+2,y+5,2,3);r(sage,x+5,y+4,2,3);
  bloom(x,y,32,'#ffb53146');
}
function roof(p:Pixels){
  const {r,poly,dice,oval,line,bloom}=p;
  // Snow-covered far slope and raised standing seams.
  poly(ink,[0,-144],[21,-163],[116,-94],[93,-63],[-93,-63]);
  poly(blue,[0,-142],[21,-161],[115,-96],[92,-70]);
  poly(powder,[0,-142],[21,-161],[114,-98],[90,-76]);
  for(let i=0;i<88;i++){
    const u=7+i,v=-143+Math.round(.76*i);
    const drift=Math.round(4+Math.sin(i*.18)*2+Math.cos(i*.33));
    line(ice,u-2,v+2,u+drift,v-drift,2);
    line(snow,u+14-drift,v-14+drift,u+14,v-14,2);
    if(!dice(4))r('#f3f9f9',u+8,v-10,3+dice(4));
    if(!dice(7))r('#c1dce7',u+6,v-8,3);
  }
  snowcap(p,16,-161,12,4);
  // Stone chimney with a frost rim around the dark flue.
  r(ink,48,-161,22,44);r('#635568',49,-159,19,40);
  for(let j=0;j<7;j++)for(let i=0;i<2;i++){
    const u=50+i*9,v=-158+j*5;
    r([rust,'#8e5649','#b5664d'][dice(3)],u,v,8,4);
    r('#d89563',u,v,7);
    r('#512d3f',u+6,v+1,2,3);
  }
  r(ink,46,-163,26,6);r(slate,46,-162,26,3);
  r(ink,52,-168,14,6);r(steel,54,-168,2,5);snowcap(p,45,-165,28,2);
  snowcap(p,48,-126,24,3);

  // The gable is assembled from short boards, then framed with carved beams.
  poly(ink,[-95,-65],[0,-143],[96,-65],[85,-60],[-84,-60]);
  for(let i=0;i<11;i++){
    const half=7+i*7,y=-133+i*6;
    r(mahogany,-half,y,half*2,6);r(i%2?rust:'#763437',-half,y,half*2,5);
    for(let j=0;j<i+1;j++)r(cedar,dice(half*2-5)-half,y+1+dice(3),4);
  }
  for(const side of [-1,1]){
    line(ink,side*52,-68,side*22,-107,5);
    line(cedar,side*52,-69,side*22,-108,2);
    line(ink,side*21,-94,side*21,-70,5);
    line(oak,side*21-1,-94,side*21-1,-69);
    line(ink,side*87,-67,0,-134,6);
    line(oak,side*87,-67,0,-134,2);
    for(let i=1;i<=88;i++){
      const u=i*side,v=-142+Math.round(i*.77);
      const dip=Math.round(1.6*Math.sin(i*.27)+1.2*Math.sin(i*.53+side));
      const d=10+dip;
      r(slate,u,v,1,d+4);r(ice,u,v-1,1,d+2);
      r(powder,u,v-2,1,d+1);r(snow,u,v-3,1,5+dip);
      if(!dice(6))r('#f4fbff',u,v+4,2);
      if(!dice(8)){
        const len=dice(9)+3;
        r(blue,u,v+d,2,len);r(powder,u,v+d+1,1,len-2);
      }
    }
    snowcap(p,side*87-6,-77,14,8);
  }
  snowcap(p,-8,-145,18,9);
  r(ink,-86,-70,173,8);r(cedar,-85,-68,171,3);r(oak,-81,-68,163);
  for(let j=-75;j<=75;j+=10){
    r(shadow,j,-67,4,3);r(honey,j+1,-67,2,2);
  }
  oval(ink,0,-100,18,18);oval(cedar,0,-101,16,16);
  oval(honey,0,-101,15,15);oval(shadow,0,-100,14,14);
  oval(flame,0,-100,12,12);oval(sun,0,-101,11,11);oval(cream,-1,-104,9,7);
  r(mahogany,-1,-114,3,28);r(mahogany,-13,-101,27,3);
  r(cream,-1,-113,1,24);r(oak,-11,-100,23);
  r(ink,-18,-87,37,5);snowcap(p,-18,-89,37,2);
  bloom(0,-100,28,'#ffb91b50');
}
function exterior(p:Pixels){
  const {r,line,oval,poly,dice,bloom}=p;
  oval('#23365355',5,0,105,14);oval('#31365475',0,2,89,9);
  poly(ink,[79,-64],[104,-88],[104,-23],[79,3]);
  for(let j=0;j<10;j++){
    const v=-62+j*6;
    line('#522936',79,v,101,v-21,6);
    line('#864338',80,v-2,101,v-23,2);
  }
  r(ink,-82,-70,164,72);planks(p,-80,-66,160,9,7);
  r(shadow,-82,-10,164,12);
  for(let i=0;i<15;i++){
    const x=-81+i*11;
    r(slate,x,-8,10,8);r('#847e81',x,-8,8,5);r(ice,x,-8,6,2);
    r('#665966',x+2,-4,4);
  }
  for(const s of [-1,1]){
    for(let i=0;i<8;i++)logEnd(p,79*s+(i%2)*s,-61+i*7,3);
    porchWindow(p,s*51,-38);
  }
  roof(p);
  // Recessed entrance, iron straps and a wreath of spruce.
  r(ink,-23,-58,47,58);r('#4c2530',-20,-55,41,52);
  for(let i=0;i<6;i++){
    const u=-17+i*6;
    r(i%2?rust:'#84412e',u,-52,5,50);r(cedar,u,-52,1,49);
    for(let j=0;j<3;j++)r('#5e3030',u+2,-46+dice(33),1,3);
  }
  for(let i=0;i<3;i++){r(ink,-12+i*9,-48,8,11);r(sun,-11+i*9,-47,6,8);r(cream,-10+i*9,-46,3,6)}
  for(const y of [-34,-11]){
    r(ink,-17,y,12,3);r(steel,-16,y,10);r(tin,-14,y+1);
  }
  for(let i=0;i<28;i++){
    const a=i/28*Math.PI*2,x=Math.cos(a)*7,y=-30+Math.sin(a)*8;
    oval(i%2?'#203c3b':'#365940',x,y,3,2);
    r(i%4?mint:scarlet,x-1,y-2,2,2);
  }
  r(red,-4,-38,9,4);r(scarlet,-3,-38,6,2);r(scarlet,1,-35,2,3);
  r(ink,12,-25,4,10);oval(oak,13,-21,2,2);r(cream,12,-22,2);
  for(const s of [-1,1]){
    const x=s*24;
    r(ink,x-3,-59,7,58);r(cedar,x-2,-57,5,54);r(oak,x-2,-54,1,48);
    r(steel,x-3,-10,7,3);r('#b7b0a1',x-2,-10,2);
    line(shadow,x,-47,x+s*9,-59,4);line(oak,x-1,-47,x+s*9,-59);
  }
  r(ink,-35,-64,71,7);r(cedar,-33,-62,67,3);snowcap(p,-35,-68,71,4);
  for(let i=0;i<3;i++){
    const x=-24-i*3,y=-3+i*5,w=1-2*x;
    r(ink,x,y,w,6);r(cedar,x+1,y,w-2,4);r(oak,x+1,y,w-2,2);r(honey,x+2,y,9);
    for(let j=0;j<5;j++)r(rust,x+2+dice(w-8),y+2,4);
    for(const s of [-1,1])snowcap(p,s*(19+i*3)-5,y,9,1);
  }
  for(const s of [-1,1]){
    oval(blue,s*60,2,28,5);oval(ice,s*61,0,28,6);
    oval(powder,s*58,-2,25,5);oval(snow,s*59,-5,18,3);
    for(let j=0;j<9;j++)r(ice,s*(44+dice(32)),dice(4),dice(4)+1);
  }
  for(let row=0;row<3;row++)for(let i=0;i<4-row;i++)logEnd(p,-82+i*8+row*4,4-row*6,3);
  snowcap(p,-81,-13,23,3);
  bloom(0,-44,27,'#f99e322b');
}
function diamond(p:Pixels,x:number,y:number,d:number,color:string){
  for(let i=-d;i<=d;i++){
    const w=d-Math.abs(i);
    p.r(color,x-w,y+i,2*w+1);
  }
}

function windowInside(p:Pixels){
  const {r,line,oval,dice,bloom}=p;
  r(ink,21,-131,50,45);r(rust,22,-130,48,42);
  r(oak,23,-129,45,2);r('#203957',25,-126,42,37);
  r('#487193',25,-122,42,31);r('#7199b3',25,-113,42,20);
  oval(cream,54,-118,5,5);oval('#45658b',56,-120,4,4);
  p.poly(ice,[25,-105],[36,-116],[43,-109],[48,-114],[66,-104],[66,-92],[25,-92]);
  for(let i=0;i<8;i++){
    const u=28+dice(35),v=-99-dice(12);
    for(let j=0;j<4;j++){
      r(j%2?teal:'#34516b',u-j,v+j*3,2*j+1,7);
      r(powder,u-j,v+j*3,2+j,1);
    }
  }
  r(ice,25,-95,42,4);r(powder,25,-95,23,2);
  for(let i=0;i<23;i++)r(snow,26+dice(39),-124+dice(27));
  for(const u of [38,52]){r(mahogany,u,-127,3,36);r(oak,u,-126,1,35)}
  r(mahogany,24,-110,44,3);r(cedar,24,-108,44);
  for(const s of [-1,1]){
    for(let i=0;i<36;i++){
      const len=4+Math.abs(i-25)*.37;
      const x=s===-1?22:70-len;
      r(red,x,-126+i,len);r(scarlet,x+1,-126+i,1);
      r('#6f2d3e',x+3,-126+i,1);
    }
    const a=46+s*22;
    r(honey,a-3,-103,7,2);r(oak,a,-101,1,4);
  }
  r(ink,19,-130,54,4);r(honey,19,-129,54);
  r(ink,20,-90,53,5);r(cedar,21,-90,51,2);r(honey,21,-90,38);
  bloom(47,-111,29,'#80cfff2b');
}
function jug(p:Pixels,x:number,y:number,color:string){
  p.r(ink,x-3,y-5,7,6);p.r(color,x-2,y-5,5,5);
  p.r(cream,x-2,y-5,1,3);p.r(tin,x-1,y-7,3,2);
  p.r(color,x+3,y-4,2,3);
}
function interior(p:Pixels){
  const {r,line,dice,oval,bloom}=p;
  r('#1a1725bd',-87,-139,175,149);r(ink,-85,-141,171,147);
  // Tongue-and-groove flooring with staggered end joints and nail heads.
  for(let j=0;j<10;j++){
    const y=-82+j*8;
    for(let x=-80;x<80;){
      const w=Math.min(80-x,23+dice(32));
      r('#642f32',x,y,w,8);
      r(['#884134','#975035','#a35736','#a25b3c'][dice(4)],x,y,w-1,7);
      r('#c07a48',x+1,y,Math.max(1,w-2));
      if(w>12){
        for(let i=0;i<5;i++)r(i%2?'#49202c55':'#fdb97455',x+dice(w-8),y+1+dice(5),3+dice(5));
        r(shadow,x+2,y+2);r(shadow,x+w-3,y+5);
      }
      x+=w;
    }
  }
  planks(p,-81,-136,162,9,6,true);
  r('#2c1729a8',-81,-136,162,5);r('#30172b7b',-81,-87,162,10);
  // Stone stove surround and overhead beam.
  r(shadow,-34,-133,30,51);
  for(let j=0;j<10;j++)for(let i=0;i<3;i++){
    const x=-33+i*9,y=-132+j*5;
    r([steel,'#82635e','#79524e'][dice(3)],x,y,8,4);
    r('#b8916b',x,y,7);
    r('#45313a',x+6,y+3,2);
  }
  for(const x of [-80,-40,-4,73]){
    r(shadow,x,-138,7,59);r(rust,x+1,-135,4,52);r(oak,x+1,-134,1,50);
    r(ink,x,-88,7,3);r(honey,x+1,-87);
  }
  r(ink,-86,-142,172,10);r(mahogany,-84,-140,168,6);
  r(cedar,-83,-140,165,3);r(honey,-82,-140,159);
  for(const side of [-1,1]){
    const x=side*81;
    r(ink,x-4,-138,9,142);r(rust,x-3,-137,6,137);
    r(cedar,x-2,-136,4,136);r(oak,x-2,-136,1,134);
    for(let y=-127;y<0;y+=13){
      r(mahogany,x-3,y,6,3);r(oak,x-2,y,4);
    }
    line(shadow,x,-111,x-side*21,-132,5);line(cedar,x,-112,x-side*20,-132,3);
    logEnd(p,x,-136,5);
  }
  windowInside(p);
  // Shelf of enamel mugs, a clock and a hand-drawn chart of the ridge.
  r(ink,-75,-127,28,21);r(oak,-74,-126,26,19);r('#e8c486',-72,-124,22,15);
  for(let i=0;i<20;i++){
    const y=-116+Math.round(Math.sin(i*.56)*3);
    r('#876643',-71+i,y,1,2);r('#c39460',-71+i,y+2,1,3);
  }
  line(red,-69,-113,-57,-122);r(red,-60,-122,5);r(red,-57,-123,1,4);
  r(ink,-77,-101,35,4);r(oak,-76,-101,33);
  for(let i=0;i<4;i++)jug(p,-72+8*i,-102,[mint,teal,scarlet,sage][i]);
  oval(shadow,12,-118,8,9);oval(oak,12,-119,7,7);oval(cream,12,-119,5,5);
  line(ink,12,-119,12,-123);line(ink,12,-119,15,-117);r(mahogany,11,-110,2,8);oval(honey,12,-102,2,2);
  // Woven kilim.
  r(shadow,-33,-56,73,43);
  for(let y=-55;y<-14;y+=2)r('#efba87',-35,y,77);
  r(ink,-32,-56,71,42);r(red,-31,-55,69,40);r(honey,-29,-53,65,36);
  r(teal,-28,-52,63,34);r('#26535b',-26,-50,59,30);
  for(let j=0;j<3;j++){
    const u=-17+j*20;
    diamond(p,u,-35,11,ink);diamond(p,u,-35,10,oak);diamond(p,u,-35,8,red);
    diamond(p,u,-35,5,scarlet);diamond(p,u,-35,4,honey);diamond(p,u,-35,2,teal);
  }
  for(const y of [-49,-21])for(let x=-25;x<34;x+=5){
    diamond(p,x,y,1,cream);r(sage,x+2,y,2);
  }
  for(let i=0;i<38;i++)r('#f3c99535',dice(56)-26,dice(32)-50,1+dice(4));
  for(const [x,y,w,h] of [[-56,-31,22,29],[-56,-59,21,12],[37,-61,34,11],[65,-27,12,16],[42,-20,11,8],[-34,-7,15,6]]){
    oval('#25172980',x,y,w,h);
  }
  r('#4d3037',-35,-73,34,23);r('#856357',-34,-71,32,19);
  for(let i=0;i<3;i++)r('#453442',-34+i*11,-71,1,20);
  bloom(-19,-56,57,'#ff912354');bloom(23,-69,46,'#ffc55446');
}
function bed(p:Pixels){
  const {r,dice,oval}=p;
  r(ink,-18,-35,37,61);r(rust,-16,-34,33,57);
  r(cedar,-16,-34,33,5);r(oak,-14,-34,29);
  for(const x of [-17,16]){
    r(ink,x-1,-38,4,65);r(cedar,x,-36,2,61);r(oak,x,-34,1,57);
    oval(shadow,x,-37,3,3);r(honey,x-1,-39,3,2);
  }
  r('#c79475',-15,-26,31,45);r('#f0d7b1',-14,-26,29,39);
  r('#b28169',-13,-26,26,12);r('#fff1cf',-11,-27,23,11);
  r('#ebc899',-10,-18,21,2);r('#ddad88',-6,-24,8);
  r(teal,-16,-15,33,36);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const x=-16+i*8,y=-14+j*8,odd=(i+j)%2;
    r(odd?red:'#38586b',x,y,8,8);
    diamond(p,x+4,y+4,3,odd?scarlet:sage);
    diamond(p,x+4,y+4,1,odd?cream:ice);
    r('#27153765',x+1,y+7,7);
    r('#fff8d156',x+3,y,4);
  }
  r('#29404e',-17,-14,35,5);r('#638b84',-17,-15,35,4);r(mint,-16,-15,33);
  for(let i=0;i<28;i++)r('#ffe8bc90',-15+dice(28),-15+dice(3));
  r(shadow,-19,18,39,7);r(cedar,-18,18,37,4);r(oak,-17,18,35);
  for(const x of [-17,16])logEnd(p,x,19,3);
}
function stove(p:Pixels){
  const {r,oval,bloom}=p;
  r(ink,-5,-69,10,47);r(steel,-4,-68,7,44);r('#9a8781',-3,-68,2,43);
  for(const y of [-58,-39]){r(metal,-6,y,12,4);r(tin,-5,y,9)}
  r(ink,-14,-30,29,35);r(metal,-13,-29,27,32);r(steel,-12,-28,25,28);
  r(metal,-11,-24,23,24);r(ink,-16,-31,33,5);r(tin,-14,-30,28);
  for(const x of [-12,9]){r(ink,x,3,4,5);r(tin,x,4)}
  r(oak,-9,-18,19,11);r(ink,-8,-17,17,9);r('#a82d22',-7,-16,15,7);
  r(flame,-6,-14,13,5);r(sun,-5,-12,11,3);r(honey,11,-16,3,3);
  r('#b3734c',-9,-5,19,4);r(ink,-8,-4,17,2);r(honey,-2,-4,4);
  for(const x of [-12,11])r('#fdab59',x,-25,2,19);
  // Copper kettle and enamel cup.
  oval(ink,-6,-41,5,5);oval('#87635b',-6,-41,3,4);
  oval(ink,-6,-35,7,5);oval(cedar,-6,-35,6,4);r(oak,-10,-37,3,5);
  r(ink,-10,-41,9,2);r(honey,-7,-43,3,2);r(oak,-14,-39,4,3);
  jug(p,9,-32,mint);bloom(1,-13,28,'#ff87254d');
}
function desk(p:Pixels){
  const {r,line,dice,oval,bloom}=p;
  for(const x of [-25,22]){
    r(ink,x,-18,5,28);r(cedar,x+1,-16,3,24);r(honey,x+1,-13,1,18);
  }
  r(ink,-27,-21,55,18);r(mahogany,-26,-20,53,15);
  for(const x of [-24,1]){
    r(rust,x,-15,23,9);r(cedar,x,-15,23,2);
    r(shadow,x+8,-12,7,3);r(honey,x+9,-12,5,1);
  }
  r(ink,-29,-33,59,15);planks(p,-28,-33,57,3,5,true);
  r(ink,-30,-19,61,4);r(oak,-29,-19,59,2);r(honey,-28,-19,31);
  // Lit reading lamp, open journal, brass inkpot and feather.
  r(ink,-25,-26,11,3);r(oak,-24,-27,9,2);r(honey,-21,-46,3,20);
  r(shadow,-27,-44,15,9);r(sun,-26,-43,13,7);r(cream,-25,-42,10,5);
  r(shadow,-24,-46,9,2);r(honey,-23,-46,6);bloom(-20,-39,26,'#ffb6479c');
  r(shadow,-13,-35,31,16);r(red,-12,-34,29,14);
  for(const x of [-11,3]){
    r('#e9b473',x,-34,13,13);r('#ffe8b0',x,-35,12,12);
    r('#fff5cc',x,-35,12,2);
    for(let i=0;i<4;i++)r('#946451',x+2,-32+i*2,4+dice(6));
  }
  r(mahogany,1,-34,2,13);r(scarlet,3,-23,2,6);r(honey,3,-19,2);
  oval(ink,23,-25,4,4);r(steel,21,-27,4,4);r(honey,21,-30,4,2);
  line(cream,23,-29,29,-43);line(powder,26,-35,29,-42,3);
  r(honey,26,-40,1,4);
}
function details(p:Pixels,layer:FurnitureLayer){
  const {r,oval,line,dice}=p;
  if(layer==='woodbox'){
    r(ink,-16,-16,32,24);r(mahogany,-15,-15,30,22);
    for(let j=0;j<3;j++)for(let i=0;i<4;i++)logEnd(p,-11+i*7,-5-j*6+dice(3),3);
    r(shadow,-16,-6,32,11);r(cedar,-15,-5,30,5);r(oak,-14,-5,26,2);
    for(const x of [-13,9]){r(metal,x,-7,4,13);r(tin,x+1,-4);r(tin,x+1,3)}
  }else if(layer==='cupboard'){
    r(ink,-12,-49,24,61);r(rust,-11,-48,22,57);r(shadow,-9,-45,18,42);
    r(oak,-14,-50,28,2);r(cedar,-13,-48,26,2);
    for(const y of [-32,-19,-6]){r(mahogany,-10,y,20,4);r(oak,-10,y,19,1)}
    jug(p,-5,-33,sage);jug(p,4,-33,red);
    for(let i=0;i<5;i++){
      const u=-8+i*3;
      r([cedar,teal,scarlet,sage,oak][i],u,-27-dice(3),3,8);r(honey,u,-25,2);
    }
    for(let j=0;j<3;j++)r(j%2?mint:ice,-7,-9-j*3,14,2);
    r(cedar,-9,-1,18,8);r(honey,-3,1,6,2);
    r(red,-5,-55,9,5);
    for(let i=0;i<5;i++)line(sage,0,-55,i*4-7,-59+dice(4),2);
  }else if(layer==='chair'){
    for(const x of [-9,6]){
      r(ink,x,-32,4,43);r(cedar,x+1,-31,2,40);
      r(honey,x+1,-31,1,15);
    }
    r(ink,-11,-32,23,7);r(oak,-10,-31,21,3);
    for(const x of [-4,0,4])r(mahogany,x,-25,2,13);
    r(ink,-11,-16,23,14);r(rust,-10,-14,21,11);
    r(red,-9,-16,19,9);r(scarlet,-8,-16,17,5);
    r(honey,-8,-15,16);r(oak,-9,-6,19,2);
  }else{
    for(const x of [-12,11]){r(ink,x,-48,4,51);r(cedar,x+1,-45,2,46)}
    r(ink,-15,-50,31,6);r(oak,-14,-49,29,3);
    for(const [x,a,b] of [[-8,teal,sage],[6,red,scarlet]] as const){
      r(ink,x-1,-47,2,7);
      r(ink,x-6,-40,13,22);r(a,x-6,-39,13,20);
      r(a,x-4,-35,9,26);r(b,x-3,-39,5,27);
      r(cream,x-4,-41,8,4);r(shadow,x,-32,1,21);
      r(honey,x+1,-28);r(honey,x+1,-23);
      r(b,x-6,-38,2,16);r(cream,x-6,-21,3,2);
    }
    for(const x of [-7,5]){oval(shadow,x,0,5,3);r(rust,x-3,-8,6,8);r(oak,x-3,-9,6,2)}
  }
}
function threshold(p:Pixels){
  const {r}=p;
  for(const x of [-84,21]){
    r(ink,x,-9,63,18);r(mahogany,x+1,-7,61,13);r(cedar,x+1,-7,61,6);
    r(oak,x+1,-7,61,2);r('#e39a60',x+1,-7,29);
    logEnd(p,x+2,-4,4);logEnd(p,x+60,-4,4);
  }
  r(ink,-23,-3,46,16);r(cedar,-22,-2,44,12);
  for(const y of [-2,3,8]){r(oak,-21,y,42,2);r(mahogany,-22,y+3,44)}
  snowcap(p,-23,9,8,1);snowcap(p,15,9,8,1);
}
const painted=new Map<ShelterLayer,Pixels>();
export function drawShelterLayer(c:CanvasRenderingContext2D,layer:ShelterLayer){
  let picture=painted.get(layer);
  if(!picture){
    const [x,y,w,h]=shelterSprites[layer];
    picture=pixels(w/2,h/2,-x/2,-y/2,125+layer.charCodeAt(1)*61);
    if(layer==='exterior')exterior(picture);
    else if(layer==='floor')interior(picture);
    else if(layer==='front')threshold(picture);
    else if(layer==='bed')bed(picture);
    else if(layer==='stove')stove(picture);
    else if(layer==='desk')desk(picture);
    else details(picture,layer);
    painted.set(layer,picture);
  }
  picture.draw(c);
}
