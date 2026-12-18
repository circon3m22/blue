import {abs,clamp,max,min,noise,round,sin,sqrt} from './math';

export const end=4800,limit=end+82;
export function road(x:number){
  x=clamp(x,-end,end);
  return -520+73*sin(x*.0031)+34*sin(x*.0074)-19*sin(x*.011);
}
export const cliff=(x:number)=>road(x)-107-13*sin(.022*x)-9*noise(x/26,12);
export const approach=(y:number)=>12+18*sin((y+70)*.014);
export function width(x:number){
  return max(abs(x)>end?0:60,sqrt(max(0,104**2-(abs(x)-end)**2))*.78);
}
export const asphalt=(x:number,y:number)=>abs(y-road(x))<width(x);
const color=(hex:number,v=0)=>0xff000000|clamp((hex>>16)+v,0,255)|
  clamp((hex>>8&255)+v,0,255)<<8|clamp((hex&255)+v,0,255)<<16;

// All static paving, weathering and verge textures are baked into ground tiles.
export function paving(x:number,y:number,d:number,r:number,lip:number,g:number,n:number,m:number){
  const a=abs(d),edge=a-r,drive=abs(x-approach(y)),junction=d>0&&drive<36+max(0,79-d)*.75;
  if(y<lip)return color(0x298f9e);
  if(edge<=0&&r){
    const worn=g<.026?-13:g>.97?10:0;
    const grit=round((g-.5)*8+(m-.5)*12+n*4)+worn;
    if(edge>-2)return color(0x373846,grit);
    if(edge>-7)return color(0x8e8380,grit);
    if(edge>-10&&!junction)return color(0xffefd0,grit);
    if(abs(x)<end-70){
      if(a<1.6&&((x+6000)%53)<31)return color(0xffcc63,grit);
      if(a<2&&x%53===0)return color(0xfff6b6);
      if(abs(abs(a-26)-12)<5)return color(0x505562,grit);
    }
    return color(0x595e69,grit);
  }
  const bank=y-lip+5*(n-.5);
  if(bank<19+m*8){
    const seam=noise(x/16+y/9,y/11)*.6+n*.4;
    return color(bank<3?0x344259:seam<.31?0x545365:seam<.49?0x826b65:seam<.68?0xb99173:0xeac498,round(g*11));
  }
  const verge=(m*.56+n*.44)+(g-.5)*.11;
  if((r&&edge<8+6*n)||junction||d>60&&drive<40+8*n){
    const rut=abs(drive-19)<5&&edge>12;
    return color(rut?0xc99f70:verge>.55?0xefd39a:0xdfba81,round(g*13));
  }
  return color(verge<.28?0x46834c:verge<.43?0x70a946:verge<.57?0x94bb4b:verge<.68?0xafca59:0xd9d471,g<.05?21:0);
}

// A second, elevated coastline. The cliff top stays above the moving surf.
export function offshore(out:Uint32Array,W:number,H:number,x:number,y:number,t:number){
  if(y>-470)return;
  for(let i=0;i<W;i++){
    const u=x+i,lip=cliff(u),last=min(H,Math.ceil(lip-y));
    const wave=sin(u*.064+t*2)*2+sin(u*.17-t);
    for(let j=0;j<last;j++){
      const v=y+j,k=j*W+i,d=lip-v;
      const ripple=noise(u*.09,(v+t*5)*.44),sea=noise(u/48,v/19);
      const crest=d+wave+4*ripple+5*sea;
      const band=sin(crest*.34-3*t);
      if(crest<10||crest<32&&band>.78&&ripple>.35){out[k]=color(0xf0ffef);continue}
      const depth=d+sea*43;
      const hue=depth<40?0x72ead1:depth<63?0x31cbbb:depth<96?0x18aab0:depth<142?0x198fa8:0x28799f;
      out[k]=color(ripple>.9&&band>.4?0xcbffff:hue,round((ripple-.5)*14+band*3));
    }
  }
}
