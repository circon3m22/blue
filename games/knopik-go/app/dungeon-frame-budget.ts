export type DungeonQualityCap='medium'|'low'|null;
/** Observe actual completed paints, not JS execution cost (GPU stalls are included).
 * A downgrade is sticky until leaving the dungeon, preventing render-tree churn. */
export class DungeonFrameBudget {
 private began:number|null=null;
 private frames=0;
 private slow=0;
 private cap:DungeonQualityCap;
 private limit=0;
 private apply:(cap:DungeonQualityCap)=>void;
 constructor(mobile:boolean,apply:(cap:DungeonQualityCap)=>void){this.cap=mobile?'medium':null;this.apply=apply;}
 start(){this.apply(this.cap);}
 reset(){this.began=null;this.frames=0;this.slow=0;this.limit=0;}
 sample(now:number,limit:number){
  if(this.cap==='low'||!Number.isFinite(now))return;
  const target=Math.min(60,limit);
  if(this.limit!==target){this.reset();this.limit=target;}
  if(this.began===null){this.began=now;return;}
  this.frames++;
  const elapsed=now-this.began;
  if(elapsed<1200)return;
  const fps=this.frames*1000/elapsed;
  this.began=now;this.frames=0;
  this.slow=fps<target*.85?this.slow+1:0;
  if(fps<target*.6||this.slow>=2){
   this.cap=this.cap===null?'medium':'low';this.slow=0;this.apply(this.cap);
  }
 }
}
