export const {sin,cos,hypot,floor,round,abs,min,max,sqrt,PI}=Math;
export const TAU=2*PI;
export const clamp=(n:number,lo=0,hi=1)=>max(lo,min(hi,n));
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export const ease=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export function rng(seed:number){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
const random=rng(399);
const values=Float32Array.from({length:65536},random);
export const hash=(x:number,y:number)=>values[(x&255)+((y&255)<<8)];
export function noise(x:number,y:number){
  const u=floor(x),v=floor(y);
  let a=x-u,b=y-v;a*=a*(3-2*a);b*=b*(3-2*b);
  return mix(mix(hash(u,v),hash(u+1,v),a),mix(hash(u,v+1),hash(u+1,v+1),a),b);
}
export type XY={x:number;y:number};
export const DEPTH=.72;
export const ACTOR=.58; // 2 SVG design units per model unit
export const stride=32;
