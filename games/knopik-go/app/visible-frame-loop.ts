/** Stop requesting frames when a page is hidden. Reset the frame clock on
 * resume so background time never enters the simulation. The online co-op
 * transport deliberately keeps its own lifecycle. */
export function startVisibleFrameLoop(
 tick:(now:number)=>void,
 reset:()=>void,
 doc:Pick<Document,'hidden'|'addEventListener'|'removeEventListener'>=document,
 raf:Pick<Window,'requestAnimationFrame'|'cancelAnimationFrame'>=window
){
 let frame:number|null=null,disposed=false;
 const schedule=()=>{if(!disposed&&!doc.hidden&&frame===null)frame=raf.requestAnimationFrame(run);};
 const run=(now:number)=>{frame=null;if(disposed||doc.hidden)return;tick(now);schedule();};
 const visibility=()=>{
  if(frame!==null){raf.cancelAnimationFrame(frame);frame=null;}
  reset();schedule();
 };
 doc.addEventListener('visibilitychange',visibility);schedule();
 return()=>{disposed=true;if(frame!==null)raf.cancelAnimationFrame(frame);frame=null;doc.removeEventListener('visibilitychange',visibility);};
}
