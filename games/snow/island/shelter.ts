import {dot,disk,stroke,poly,halo,type C} from './pixels';
import {hash} from '../lab/math';

export function busStop(g:C,x:number,y:number,scale:number){
  const ink='#213049',snow='#fffef1',steel='#456084',gold='#ffd483';
  g.save();g.translate(Math.round(x),Math.round(y));g.scale(scale,scale);
  disk(g,'#48638859',0,1,71,7);
  dot(g,ink,-49,-62,94,63);dot(g,'#516c88',-46,-56,88,52);
  for(let i=0;i<3;i++){
    const u=-44+i*29;
    dot(g,'#96b6c5',u,-55,26,38);
    poly(g,'#c7e4ea',[u,-54],[u+18,-54],[u,-26]);
    for(let n=0;n<26;n++)dot(g,'#dfeef2',u+hash(i,n)*24,-20-hash(n,i)*6,2,2);
  }
  for(const u of [-48,40]){
    dot(g,ink,u,-58,6,60);dot(g,steel,u+2,-57,2,57);
    disk(g,'#bfdaeb',u+3,1,10,3);disk(g,snow,u,0,9,2);
  }
  for(const u of [-33,14])dot(g,ink,u,-11,5,12);
  for(const j of [-22,-17,-11]){
    dot(g,ink,-38,j,62,5);dot(g,'#af5a35',-37,j,60,3);dot(g,gold,-37,j,60);
  }
  dot(g,ink,18,-49,17,25);dot(g,'#fff4c2',19,-48,15,22);
  for(let j=0;j<6;j++)dot(g,j?'#776673':'#be3d3e',21,-46+j*3,11,1);
  poly(g,ink,[-56,-55],[-44,-70],[39,-70],[53,-55],[53,-52],[-56,-52]);
  dot(g,'#b53536',-54,-59,105,5);dot(g,'#f47748',-53,-59,103);
  for(let j=0;j<15;j++){
    const u=-48+j*6.6;
    disk(g,'#accce2',u,-61,7,5+hash(j,1)*4);disk(g,snow,u,-64,6,4+hash(j,4)*4);
    if(j%3)dot(g,'#e1f4ff',u,-58,1,6+hash(j,0)*5);
  }
  dot(g,gold,-16,-52,27,3);halo(g,-3,-48,37,'#ffb94591');
  dot(g,ink,59,-66,4,70);dot(g,'#85a0bd',60,-59,1,62);
  dot(g,ink,48,-83,26,28);dot(g,'#2559a1',49,-82,24,26);dot(g,snow,52,-79,18,18);
  dot(g,ink,55,-76,12,12);dot(g,'#87d2e7',56,-74,10,5);
  for(const u of [56,64]){dot(g,gold,u,-67,2);dot(g,ink,u,-64,2,2)}
  disk(g,snow,61,-83,13,3);disk(g,snow,60,3,13,3);
  g.restore();
}
