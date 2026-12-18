export type WorldGraphicsMode="fast"|"soft"|"rich"|"ultra"|"cinematic"|"extreme";
export type FpsLimit=30|45|60|120;
export const sanitizeWorldGraphics=(value:unknown):WorldGraphicsMode=>value==="fast"||value==="rich"||value==="ultra"||value==="cinematic"||value==="extreme"?value:"soft";
export const sanitizeFpsLimit=(value:unknown):FpsLimit=>value===30||value===45||value===120?value:60;
/** Throttle presentation only: game logic and input keep their existing fixed cadence. */
export class FramePaintLimiter {
 private next=0;
 private limit:FpsLimit|null=null;
 reset(){this.next=0;this.limit=null;}
 due(now:number,limit:FpsLimit=60){
  if(!Number.isFinite(now))return false;
  const cap=sanitizeFpsLimit(limit);
  if(this.limit!==cap){this.next=0;this.limit=cap;}
  const step=1000/cap;
  if(this.next!==0&&now+1<this.next)return false;
  // A missed display slot is gone; painting it late would create a burst
  // of back-to-back heavy frames immediately after a stall.
  this.next=this.next===0||now>=this.next+step?now+step:this.next+step;
  return true;
 }
}
