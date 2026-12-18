// Inputs are sampled by the fixed-step simulation. Press edges survive render frames
// without physics ticks. Releasing a second pointer never cancels the walking thumb.
export type Command='interact'|'attack'|'roll'|'pulse'|'buggy';
const bindings:Record<string,Command>={KeyE:'interact',KeyJ:'attack',KeyF:'attack',Space:'attack',KeyQ:'roll',KeyR:'pulse',KeyG:'pulse',KeyB:'buggy'};
const dirs=(k:Set<string>,a:string,b:string)=>Number(k.has(a)||k.has(b));
export class IslandControls {
 held=new Set<string>(); edges=new Set<Command>(); thumb=-1; x=0;y=0;
 private pedals={gas:-1,reverse:-1,brake:-1};
 pedal(kind:'gas'|'reverse'|'brake',id:number){if(this.pedals[kind]<0&&!Object.values(this.pedals).includes(id))this.pedals[kind]=id;}
 releasePedal(id:number){for(const key of ['gas','reverse','brake'] as const)if(this.pedals[key]===id)this.pedals[key]=-1;}
 clearPedals(){this.pedals.gas=this.pedals.reverse=this.pedals.brake=-1;}
 clear(){this.held.clear();this.edges.clear();this.thumb=-1;this.x=this.y=0;this.clearPedals();}
 filterKeyboardEvent(e:Pick<KeyboardEvent,'type'|'code'|'metaKey'|'altKey'|'ctrlKey'>){
  // Don't intercept modified shortcuts, but always release a tracked key.
  if(e.type==='keyup'){this.key(e.code,false);return true;}
  return e.metaKey||e.altKey||e.ctrlKey;
 }
 key(code:string,down:boolean,repeat=false){
  if(!(code in bindings)&&!['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','ShiftLeft','ShiftRight'].includes(code))return false;
  if(down){if(!repeat&&!this.held.has(code)&&code in bindings)this.edges.add(bindings[code]);this.held.add(code);}else this.held.delete(code);return true;
 }
 stick(id:number,dx:number,dy:number,start=false){
  if(start&&this.thumb<0)this.thumb=id;
  if(this.thumb!==id)return;
  const n=Math.hypot(dx,dy),scale=n>1?1/n:1;
  this.x=n<.13?0:dx*scale;this.y=n<.13?0:dy*scale;
 }
 release(id:number){if(this.thumb===id){this.thumb=-1;this.x=this.y=0;}}
 sample(){const k=this.held,keyboardThrottle=dirs(k,'KeyW','ArrowUp')-dirs(k,'KeyS','ArrowDown'),
  x=this.x+dirs(k,'KeyD','ArrowRight')-dirs(k,'KeyA','ArrowLeft'),y=this.y-keyboardThrottle,m=Math.max(1,Math.hypot(x,y));
  const result={dx:x/m,dy:y/m,driveX:x,driveY:y,keyboardThrottle,stick:this.thumb>=0,gas:this.pedals.gas>=0,reverse:this.pedals.reverse>=0,brake:this.pedals.brake>=0||k.has('Space'),sprint:k.has('ShiftLeft')||k.has('ShiftRight')||Math.hypot(this.x,this.y)>.9,interact:this.edges.has('interact'),attack:this.edges.has('attack'),roll:this.edges.has('roll'),pulse:this.edges.has('pulse'),buggy:this.edges.has('buggy')};this.edges.clear();return result;}
}
