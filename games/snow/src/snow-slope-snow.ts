import {clamp,ease} from './snow-route';
import {snowRandom} from './snow-random';
import {slopeSlides} from './snow-ski-course';

export const SLOUGH_RELEASE=.26;
export const SLOUGH_END=3.45;

export function makeSlopeSloughs(seed:number){
  const rand=snowRandom(seed^0x53a9b5b1);
  return slopeSlides.map(shelf=>({
    ...shelf,at:-Infinity,settled:false,strain:0,gust:0,strength:.70+rand()*.31,
    stability:.125+rand()*.175,windLoad:.35+rand()*.59,
    across:107+rand()*53,down:133+rand()*64,
  }));
}

export type SlopeSlough=ReturnType<typeof makeSlopeSloughs>[number];

export function sloughProgress(age:number){
  const elapsed=Math.max(0,age-SLOUGH_RELEASE);
  if(elapsed<.9)return .63*(elapsed/.9)**1.62;
  const coast=clamp((elapsed-.9)/1.02,0,1);
  return .63+.37*(1-(1-coast)**1.7);
}

export function sloughX(slide:SlopeSlough,progress:number){
  return slide.x+slide.direction*slide.across*progress*(.57+.43*progress);
}

export function sloughY(slide:SlopeSlough,progress:number){
  return slide.y+slide.down*progress;
}

export function sloughPressure(slide:SlopeSlough,age:number,x:number,y:number){
  if(age<=SLOUGH_RELEASE||age>=2.61)return 0;
  const head=sloughProgress(age);
  const dx=(x-sloughX(slide,head))/(24+47*head),dy=(y-sloughY(slide,head))/(24+54*head);
  const radius=dx*dx+dy*dy;
  return Math.max(0,1-radius)*ease(SLOUGH_RELEASE,SLOUGH_RELEASE+.25,age)*(1-ease(1.43,2.61,age))*slide.strength;
}
