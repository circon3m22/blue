import {sheet,disk,dot,stroke,halo,type C} from '../island/pixels';
import {abs,clamp,ease,hash,noise,rng,round,sin,cos} from './math';
import type {Batch,Sprite} from './batch';
import type {Prop} from './world';

const width=198,height=252,cx=92,base=219;
const embers=['#992629','#e94419','#ff7a19','#ffb42c','#ffda46','#fff49d','#fffceb'];
const smoke=['#372839','#473746','#605162','#766877','#97858b','#b2a1a1'];
const stamps=new WeakMap<Sprite,number>();
function rubble(g:C,seed:number){
  const rand=rng(387+seed);
  disk(g,'#38223566',1,0,78,24);
  for(let n=0;n<124;n++){
    const a=rand()*6.28,r=rand()**.5;
    disk(g,n%4?'#41333a':'#554446',cos(a)*r*64,sin(a)*r*17,4+rand()*10,2+rand()*4);
  }
  for(let i=0;i<32;i++){
    const x=rand()*104-56,y=rand()*25-15;
    const u=x+rand()*42-20,v=y-4-rand()*12;
    stroke(g,'#251d29',x,y,u,v,5);
    stroke(g,'#664c46',x,y,u,v,2);stroke(g,'#947767',x+1,y,u+1,v);
  }
  for(const x of [-51,-18,14,46]){
    const h=12+round(rand()*30),u=x+rand()*9-5;
    stroke(g,'#201e2b',x,-3,u,-h,7);
    stroke(g,'#453038',x+1,-3,u+1,-h,4);
    stroke(g,'#96705c',x+1,-3,u+1,-h);
    for(let i=0;i<7;i++)dot(g,i%2?'#452e30':'#231924',u+i,-h-rand()*6,1,7);
  }
  for(let i=0;i<400;i++){
    const a=rand()*6.28,r=rand()**.6;
    dot(g,['#cec0a3','#998784','#302531','#77615b'][i%4],cos(a)*r*84,sin(a)*r*26,1+rand()*3,1+rand());
  }
}
// Two fronts: fire climbs the walls, then runs up the thatch. Sample a
// continuous heat field so tongues merge and break up as hot air rises.
function flames(g:C,t:number,seed:number,fall:number){
  const wind=sin(t*3+seed)*4+8;
  for(let roof=0;roof<2;roof++){
    const age=t-roof*1.35;
    if(age<=0)continue;
    const power=ease(0,1.9,age)*ease(13-roof,6,t)*(1-fall*.55);
    if(power<.04)continue;
    const width=roof?66:57;
    for(let i=-width;i<=width;i+=2){
      const size=power*ease(width+1,width*.56,abs(i))*ease(-.4,.6,age-abs(i)*.026);
      if(size<.04)continue;
      const base=(roof?-85+abs(i)*.61:-5)*(1-fall)-fall*hash(i,seed)*9;
      const h=(roof?63:85)*size;
      const start=-6+noise(i*.19+seed,t*4)*7;
      for(let j=round(start);j<h;j+=2){
        const f=j/h;
        const x=i+wind*f+4*sin(f*7-t*7+i*.06)*f;
        const u=(i+seed*19)+noise(i*.08,j*.045-t*4)*12;
        const a=noise(u*.064,j*.032-t*2.9)*.58+noise(u*.15,j*.09-t*6)*.31+noise(u*.32,j*.19-t*9)*.11;
        const heat=1.48*(a-.44)+.81-f+size*.1;
        if(heat<=0)continue;
        dot(g,embers[Math.min(6,Math.floor(heat*5.7))],x,base-j,3,2);
      }
    }
  }
}
function plume(g:C,t:number,seed:number,roof:number,intensity:number){
  for(let n=0;n<15;n++){
    const a=(t*.36+hash(n,seed))%1;
    const u=(hash(n,5+seed)-.5)*75+a*49+9*sin(t*2+n);
    const v=-roof-a*154;
    const r=(10+hash(n,14)*13)*(1+a*.67);
    g.globalAlpha=intensity*ease(.89,.46,a)*.83;
    for(let j=-r;j<=r;j+=3){
      const size=Math.sqrt(r*r-j*j)*(.82+.42*noise(j*.14+n,t*1.6));
      const lit=clamp(.24-j/r*.31+a*.29+hash(n,4)*.23);
      dot(g,smoke[round(lit*5)],u-size,v+j,2*size,3);
    }
  }
  g.globalAlpha=1;
}
let canvas:C;
export function burningHut(b:Batch,p:Prop,index:number,age:number,front:boolean){
  const baseSprite=b.atlas.entries.get('gear'+p.variant)!;
  const slot=b.atlas.add('fire-hut-'+index,width,height,cx,base,()=>{});
  const tick=Math.min(360,Math.floor(age*18));
  if(stamps.get(slot)!==tick){
    stamps.set(slot,tick);
    const g=canvas??=sheet(width,height,{willReadFrequently:true});
    g.setTransform(1,0,0,1,cx,base);g.clearRect(-cx,-base,width,height);
    const t=tick/18,seed=index+21,fall=ease(4.7,7.3,t),power=ease(0,2,t)*ease(13,6,t);
    if(fall>0){g.globalAlpha=fall;rubble(g,seed);g.globalAlpha=1}
    if(t<18)plume(g,t,seed,70-50*fall,power+.38*ease(18,9,t)*fall);
    if(fall<1){
      // Drop the rafters in separate strips as the supporting posts fail.
      for(let x=0;x<156;x+=6){
        const off=x-78;
        const collapse=ease(4.3+hash(x,seed)*.9,7.3,t);
        const sink=collapse*(93+hash(x,3)*27);
        g.globalAlpha=1-ease(.68,1,collapse);
        g.drawImage(b.atlas.surface,baseSprite.u+x,baseSprite.v,6,154,off,-140+sink,6,154-sink);
      }
      g.globalCompositeOperation='source-atop';g.globalAlpha=ease(.5,5,t)*.78;
      dot(g,'#301e23',-76,-140,152,152);
      g.globalCompositeOperation='source-over';g.globalAlpha=1;
    }
    if(t<20){
      if(power>.01)halo(g,0,-38,91,'#ff79195e');
      flames(g,t,seed,fall);
      for(let j=0;j<95;j++){
        const u=(t*(.42+.46*hash(j,14))+hash(j,seed))%1;
        const x=(hash(j,4)-.5)*117+u*(28+11*sin(j+5*t));
        const y=-u*171-10;
        if(u<power)dot(g,j%3?'#ffc341':'#fff7bd',x,y,1+j%2,2+j%3);
        if(fall&&hash(j,2)<ease(20,10,t))dot(g,j%2?'#f56121':'#ffb545',x*.71,-hash(j,1)*19+6,2,1);
      }
    }
    b.update(slot,g.getImageData(0,0,width,height));
  }
  b.draw(slot,p.x,p.y,1,1,0,1,front);
}
