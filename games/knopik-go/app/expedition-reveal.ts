/**
 * The Hibiscus round must not hide signals during a phone interruption.
 * Keep at most one timer and replay only an interrupted (not finished) flash.
 */
export function revealExpeditionSequence(
 sequence: readonly number[],
 flash: (cell: number) => void,
 done: () => void,
 doc: Pick<Document,'hidden'|'addEventListener'|'removeEventListener'> = document,
 page: Pick<Window,'addEventListener'|'removeEventListener'> = window
){
 let index=0,lit=false,doneShowing=false,pageHidden=false,stopped=false;
 let timer: ReturnType<typeof setTimeout>|null=null;
 const cancel=()=>{
  if(timer!==null){clearTimeout(timer);timer=null;}
  if(lit){lit=false;flash(-1);}
 };
 const schedule=(delay:number,action:()=>void)=>{
  timer=setTimeout(()=>{
   timer=null;
   if(stopped||doneShowing||pageHidden||doc.hidden){cancel();return;}
   action();
  },delay);
 };
 const next=()=>{
  if(index>=sequence.length){doneShowing=true;done();return;}
  lit=true;flash(sequence[index]);
  schedule(480,()=>{
   lit=false;flash(-1);index++;
   schedule(index===sequence.length?320:220,next);
  });
 };
 const visibility=()=>{
  if(stopped||doneShowing)return;
  if(doc.hidden||pageHidden){cancel();return;}
  if(timer===null)schedule(500,next);
 };
 const hidePage=()=>{pageHidden=true;visibility();};
 const showPage=()=>{pageHidden=false;visibility();};
 doc.addEventListener('visibilitychange',visibility);
 page.addEventListener('pagehide',hidePage);
 page.addEventListener('pageshow',showPage);
 visibility();
 return ()=>{
  stopped=true;
  if(timer!==null)clearTimeout(timer);
  doc.removeEventListener('visibilitychange',visibility);
  page.removeEventListener('pagehide',hidePage);
  page.removeEventListener('pageshow',showPage);
 };
}
